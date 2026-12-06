package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	bolt "go.etcd.io/bbolt"
	"golang.org/x/crypto/bcrypt"
)

//go:embed web/*
var assets embed.FS

type account struct {
	Password []byte
	Stories  []story
}
type session struct {
	User    string
	Expires time.Time
}
type app struct {
	db          *bolt.DB
	model, base string
	secure      bool
	generation  chan struct{}
}

var (
	users      = []byte("users")
	sessions   = []byte("sessions")
	username   = regexp.MustCompile("^[a-z0-9_]{3,24}$")
	word       = regexp.MustCompile("^[a-zA-Z][a-zA-Z'-]{0,29}$")
	errExists  = errors.New("account exists")
	errLogin   = errors.New("invalid credentials")
	errMissing = errors.New("story missing")
)

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func main() {
	db, err := bolt.Open(env("WORDTRAIL_DB", "wordtrail.db"), 0600, &bolt.Options{Timeout: time.Second})
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
	if err := db.Update(func(tx *bolt.Tx) error {
		for _, name := range [][]byte{users, sessions} {
			if _, err := tx.CreateBucketIfNotExists(name); err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		log.Fatal(err)
	}
	a := &app{db: db, model: os.Getenv("OLLAMA_MODEL"), base: strings.TrimRight(env("OLLAMA_URL", "http://127.0.0.1:11434"), "/"), secure: os.Getenv("COOKIE_SECURE") == "1", generation: make(chan struct{}, 2)}
	server := &http.Server{Addr: env("ADDR", "127.0.0.1:8080"), Handler: a.routes(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 100 * time.Second, IdleTimeout: 60 * time.Second}
	log.Printf("Wordtrail · http://%s", server.Addr)
	if err := server.ListenAndServe(); err != nil {
		log.Print(err)
	}
}

func (a *app) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/register", a.auth(true))
	mux.HandleFunc("POST /api/login", a.auth(false))
	mux.HandleFunc("POST /api/logout", a.logout)
	mux.HandleFunc("GET /api/state", a.state)
	mux.HandleFunc("POST /api/stories", a.createStory)
	mux.HandleFunc("POST /api/stories/{id}/review", a.review)
	web, _ := fs.Sub(assets, "web")
	mux.Handle("GET /", http.FileServer(http.FS(web)))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasPrefix(r.URL.Path, "/api/") {
			w.Header().Set("Cache-Control", "no-store")
			if r.Method == http.MethodPost && (strings.Split(r.Header.Get("Content-Type"), ";")[0] != "application/json" || r.Header.Get("Sec-Fetch-Site") == "cross-site") {
				fail(w, 415, "请通过本站提交请求。")
				return
			}
		}
		mux.ServeHTTP(w, r)
	})
}

func decode(w http.ResponseWriter, r *http.Request, target any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	if d.Decode(target) != nil || d.Decode(new(any)) != io.EOF {
		fail(w, 400, "请求格式有误。")
		return false
	}
	return true
}

func respond(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func fail(w http.ResponseWriter, status int, message string) {
	respond(w, status, map[string]string{"error": message})
}

func put(bucket *bolt.Bucket, key []byte, value any) error {
	data, err := json.Marshal(value)
	if err != nil {
		return err
	}
	return bucket.Put(key, data)
}

func sessionKey(token string) []byte {
	hash := sha256.Sum256([]byte(token))
	return hash[:]
}

func (a *app) cookie(w http.ResponseWriter, token string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: "wordtrail", Value: token, Path: "/", HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: a.secure, MaxAge: maxAge})
}

func (a *app) auth(register bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var form struct{ User, Password string }
		if !decode(w, r, &form) {
			return
		}
		user := strings.ToLower(strings.TrimSpace(form.User))
		if !username.MatchString(user) || len(form.Password) < 8 || len(form.Password) > 72 {
			fail(w, 400, "用户名需为 3–24 位字母、数字或下划线，密码需为 8–72 字节。")
			return
		}
		var err error
		var record account
		if register {
			record.Password, err = bcrypt.GenerateFromPassword([]byte(form.Password), bcrypt.DefaultCost)
		} else {
			err = a.db.View(func(tx *bolt.Tx) error {
				data := tx.Bucket(users).Get([]byte(user))
				if data == nil {
					return errLogin
				}
				return json.Unmarshal(data, &record)
			})
			if err == nil && bcrypt.CompareHashAndPassword(record.Password, []byte(form.Password)) != nil {
				err = errLogin
			}
		}
		var secret [32]byte
		if err == nil {
			_, err = rand.Read(secret[:])
		}
		token := hex.EncodeToString(secret[:])
		if err == nil {
			err = a.db.Update(func(tx *bolt.Tx) error {
				bucket := tx.Bucket(users)
				if register {
					if bucket.Get([]byte(user)) != nil {
						return errExists
					}
					record.Stories = []story{demo}
					if err := put(bucket, []byte(user), record); err != nil {
						return err
					}
				}
				return put(tx.Bucket(sessions), sessionKey(token), session{user, time.Now().Add(7 * 24 * time.Hour)})
			})
		}
		switch err {
		case nil:
			a.cookie(w, token, 7*24*3600)
			respond(w, 200, map[string]string{"user": user})
		case errLogin:
			fail(w, 401, "用户名或密码有误。")
		case errExists:
			fail(w, 409, "这个用户名已被使用。")
		default:
			log.Print(err)
			fail(w, 500, "暂时无法完成登录或注册。")
		}
	}
}

func (a *app) currentUser(r *http.Request) string {
	cookie, err := r.Cookie("wordtrail")
	if err != nil {
		return ""
	}
	var s session
	err = a.db.View(func(tx *bolt.Tx) error {
		return json.Unmarshal(tx.Bucket(sessions).Get(sessionKey(cookie.Value)), &s)
	})
	if err != nil || time.Now().After(s.Expires) {
		return ""
	}
	return s.User
}

func (a *app) logout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie("wordtrail"); err == nil {
		if err := a.db.Update(func(tx *bolt.Tx) error {
			return tx.Bucket(sessions).Delete(sessionKey(c.Value))
		}); err != nil {
			fail(w, 500, "退出失败，请重试。")
			return
		}
	}
	a.cookie(w, "", -1)
	respond(w, 200, struct{}{})
}

func (a *app) state(w http.ResponseWriter, r *http.Request) {
	user := a.currentUser(r)
	record := account{Stories: []story{demo}}
	if user != "" {
		if err := a.db.View(func(tx *bolt.Tx) error {
			return json.Unmarshal(tx.Bucket(users).Get([]byte(user)), &record)
		}); err != nil {
			fail(w, 500, "暂时无法读取故事。")
			return
		}
	}
	respond(w, 200, map[string]any{"user": user, "stories": record.Stories, "ai": a.model != ""})
}

func updateAccount(tx *bolt.Tx, user string, edit func(*account) error) error {
	b := tx.Bucket(users)
	var record account
	if err := json.Unmarshal(b.Get([]byte(user)), &record); err != nil {
		return err
	}
	if err := edit(&record); err != nil {
		return err
	}
	return put(b, []byte(user), record)
}

func (a *app) createStory(w http.ResponseWriter, r *http.Request) {
	user := a.currentUser(r)
	if user == "" {
		fail(w, 401, "登录后即可生成并保存故事。")
		return
	}
	var form struct {
		Words string
		Level string
	}
	if !decode(w, r, &form) {
		return
	}
	words := splitWords(form.Words)
	if len(words) < 1 || len(words) > 12 {
		fail(w, 400, "请输入 1–12 个英文单词，用空格、换行或逗号分隔。")
		return
	}
	for _, item := range words {
		if !word.MatchString(item) {
			fail(w, 400, "请输入有效的英文单词，每个单词最多 30 个字符。")
			return
		}
	}
	if form.Level != "A2" && form.Level != "B1" && form.Level != "B2" {
		fail(w, 400, "请选择故事难度。")
		return
	}
	if a.model == "" {
		fail(w, 503, "尚未配置 Ollama 模型，可以先练习示例故事。")
		return
	}
	select {
	case a.generation <- struct{}{}:
		defer func() { <-a.generation }()
	default:
		fail(w, 429, "故事生成繁忙，请稍后重试。")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 85*time.Second)
	defer cancel()
	s, err := a.generate(ctx, words, form.Level)
	if err != nil {
		log.Print(err)
		fail(w, 502, "暂时无法生成完整故事，请检查 Ollama 模型或重试。")
		return
	}
	err = a.db.Update(func(tx *bolt.Tx) error {
		return updateAccount(tx, user, func(record *account) error {
			record.Stories = append([]story{s}, record.Stories...)
			return nil
		})
	})
	if err != nil {
		log.Print(err)
		fail(w, 500, "保存故事失败，请重试。")
		return
	}
	respond(w, 201, s)
}

func (a *app) review(w http.ResponseWriter, r *http.Request) {
	user := a.currentUser(r)
	if user == "" {
		fail(w, 401, "登录后即可保存复习进度。")
		return
	}
	var reviewed story
	err := a.db.Update(func(tx *bolt.Tx) error {
		return updateAccount(tx, user, func(record *account) error {
			for i := range record.Stories {
				s := &record.Stories[i]
				if s.ID == r.PathValue("id") {
					s.Reviews++
					reviewed = *s
					return nil
				}
			}
			return errMissing
		})
	})
	if err == errMissing {
		fail(w, 404, "未找到这篇故事。")
		return
	}
	if err != nil {
		log.Print(err)
		fail(w, 500, "保存进度失败，请重试。")
		return
	}
	respond(w, 200, reviewed)
}
