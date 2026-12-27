package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"golang.org/x/crypto/bcrypt"
	"local/pocketbaseapp/backend/internal/catalog"
	"net/http"
	"net/mail"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

const lifetime = 8 * time.Hour

type account struct{ ID, Created, Email string }

func (a account) owner() string { return a.ID + "@" + a.Created }

type session struct {
	user    account
	expires time.Time
}
type sessions struct {
	sync.Mutex
	db       catalog.Store
	kind     string
	entries  map[string]session
	attempts []time.Time
}

func (s *sessions) permit() bool {
	s.Lock()
	defer s.Unlock()
	now := time.Now()
	for len(s.attempts) > 0 && now.Sub(s.attempts[0]) > time.Minute {
		s.attempts = s.attempts[1:]
	}
	for id, v := range s.entries {
		if now.After(v.expires) {
			delete(s.entries, id)
		}
	}
	if len(s.attempts) >= 30 || len(s.entries) >= 512 {
		return false
	}
	s.attempts = append(s.attempts, now)
	return true
}
func (s *sessions) sessionID(r *http.Request) string {
	c, e := r.Cookie(cookieName + s.kind)
	if e != nil {
		return ""
	}
	return c.Value
}
func (s *sessions) replace(w http.ResponseWriter, r *http.Request, result *account) {
	s.Lock()
	defer s.Unlock()
	delete(s.entries, s.sessionID(r))
	cookie := &http.Cookie{Name: cookieName + s.kind, Path: "/api/" + s.kind + "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: -1}
	if result != nil {
		cookie.Value = rand.Text()
		cookie.MaxAge = int(lifetime.Seconds())
		s.entries[cookie.Value] = session{*result, time.Now().Add(lifetime)}
	}
	http.SetCookie(w, cookie)
}
func (s *sessions) authenticate(w http.ResponseWriter, r *http.Request) {
	if !s.permit() {
		http.Error(w, "请求过于频繁，请稍后再试", 429)
		return
	}
	var in struct{ Email, Password, Confirm string }
	if !decode(w, r, &in) {
		return
	}
	email := strings.TrimSpace(in.Email)
	a, e := mail.ParseAddress(email)
	if e != nil || a.Address != email || len(email) > 254 || len(in.Password) == 0 || len(in.Password) > 72 {
		http.Error(w, "请检查邮箱和密码格式", 400)
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	var u account
	fail := func() { http.Error(w, "账号服务暂不可用", 503) }
	if s.kind == "user" && r.URL.Path == "/api/user/register" {
		if utf8.RuneCountInString(in.Password) < 8 || in.Password != in.Confirm {
			http.Error(w, "密码至少 8 个字符，且两次输入需一致", 400)
			return
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(in.Password), 12)
		if err != nil {
			fail()
			return
		}
		err = s.db.QueryRowContext(ctx, "INSERT INTO pb_catalog.accounts(id,email,password_hash,created) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id,email,created", rand.Text(), email, string(hash), time.Now().UTC().Format("2006-01-02 15:04:05.000Z")).Scan(&u.ID, &u.Email, &u.Created)
		if err == sql.ErrNoRows {
			http.Error(w, "注册未完成，请检查邮箱或尝试登录", 400)
			return
		}
		if err != nil {
			fail()
			return
		}
	} else {
		var hash string
		err := s.db.QueryRowContext(ctx, "SELECT id,email,created,password_hash FROM pb_catalog.accounts WHERE kind=$1 AND lower(email)=lower($2)", s.kind, email).Scan(&u.ID, &u.Email, &u.Created, &hash)
		if err != nil && err != sql.ErrNoRows {
			fail()
			return
		}
		if err == sql.ErrNoRows {
			bcrypt.GenerateFromPassword([]byte(in.Password), 12)
		}
		if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(in.Password)) != nil {
			http.Error(w, "邮箱或密码不正确", 401)
			return
		}
	}
	s.replace(w, r, &u)
	reply(w, map[string]string{"email": u.Email})
}
func (s *sessions) current(w http.ResponseWriter, r *http.Request) (account, bool) {
	id := s.sessionID(r)
	s.Lock()
	v, ok := s.entries[id]
	s.Unlock()
	if ok && time.Now().Before(v.expires) {
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		err := s.db.QueryRowContext(ctx, "SELECT email FROM pb_catalog.accounts WHERE kind=$1 AND id=$2 AND created=$3", s.kind, v.user.ID, v.user.Created).Scan(&v.user.Email)
		if err != nil && err != sql.ErrNoRows {
			http.Error(w, "账号服务暂不可用", 503)
			return account{}, false
		}
		if err == nil {
			return v.user, true
		}
	}
	s.Lock()
	delete(s.entries, id)
	s.Unlock()
	http.Error(w, "请先登录", 401)
	return account{}, false
}
func (s *sessions) active(r *http.Request) bool {
	s.Lock()
	defer s.Unlock()
	v, ok := s.entries[s.sessionID(r)]
	return ok && time.Now().Before(v.expires)
}
