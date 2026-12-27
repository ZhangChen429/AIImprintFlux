package main

import (
	"context"
	"encoding/json"
	"io"
	frontend "local/pocketbaseapp"
	"local/pocketbaseapp/backend/internal/catalog"
	"log"
	"net/http"

	"strings"
	"time"
	"unicode/utf8"
)

type Note struct {
	Body    string
	Created string
}

func decode(w http.ResponseWriter, r *http.Request, dest any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192))
	d.DisallowUnknownFields()
	if d.Decode(dest) != nil || d.Decode(new(any)) != io.EOF {
		http.Error(w, "请检查输入格式", 400)
		return false
	}
	return true
}
func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	json.NewEncoder(w).Encode(v)
}
func handler(db catalog.Store) http.Handler {
	s := &sessions{db: db, kind: "user", entries: make(map[string]session)}
	mux := http.NewServeMux()
	admin := &sessions{db: db, kind: "admin", entries: make(map[string]session)}
	mux.HandleFunc("POST /api/admin/login", admin.authenticate)
	mux.HandleFunc("POST /api/admin/logout", func(w http.ResponseWriter, r *http.Request) { admin.replace(w, r, nil); w.WriteHeader(204) })
	mux.HandleFunc("GET /api/admin/overview", func(w http.ResponseWriter, r *http.Request) {
		if _, ok := admin.current(w, r); !ok {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		var users, notes int
		if db.QueryRowContext(ctx, "SELECT count(*),(SELECT count(*) FROM pb_catalog.private_notes) FROM pb_catalog.accounts WHERE kind='user'").Scan(&users, &notes) != nil {
			http.Error(w, "读取失败", 503)
			return
		}
		reply(w, map[string]int{"users": users, "notes": notes})
	})
	for path, file := range map[string]string{"/admin/{$}": "admin.html", "/admin.js": "admin.js", "/{$}": "index.html", "/app.js": "app.js", "/style.css": "style.css", "/icon.svg": "icon.svg"} {
		mux.HandleFunc("GET "+path, func(w http.ResponseWriter, r *http.Request) {
			http.ServeFileFS(w, r, frontend.Assets, "frontend/account/"+file)
		})
	}
	mux.HandleFunc("GET /api/user/world/", func(w http.ResponseWriter, r *http.Request) {
		const prefix = "/api/user/world/"
		name := strings.TrimPrefix(r.URL.Path, prefix)
		if name == "" || name == "index.html" {
			if !s.active(r) {
				http.Redirect(w, r, "/", http.StatusSeeOther)
				return
			}
			if _, ok := s.current(w, r); !ok {
				return
			}
			name = "index.html"
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
		} else {
			if !s.active(r) {
				http.Error(w, "请先登录", 401)
				return
			}
			if name != "gate.glb" && !strings.HasPrefix(name, "assets/") {
				http.NotFound(w, r)
				return
			}
		}
		switch {
		case strings.HasSuffix(name, ".wasm"):
			w.Header().Set("Content-Type", "application/wasm")
		case strings.HasSuffix(name, ".js"):
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		case strings.HasSuffix(name, ".glb"):
			w.Header().Set("Content-Type", "model/gltf-binary")
		}
		http.ServeFileFS(w, r, frontend.Assets, "frontend/dist/"+name)
	})
	for _, path := range []string{"login", "register"} {
		mux.HandleFunc("POST /api/user/"+path, s.authenticate)
	}
	mux.HandleFunc("POST /api/user/logout", func(w http.ResponseWriter, r *http.Request) { s.replace(w, r, nil); w.WriteHeader(204) })
	for _, path := range []string{"/notes", "/fields"} {
		mux.HandleFunc(path, func(w http.ResponseWriter, r *http.Request) {
			http.Error(w, "请登录并使用 /api/user"+r.URL.Path, 401)
		})
	}
	mux.HandleFunc("/api/user/", func(w http.ResponseWriter, r *http.Request) {
		u, ok := s.current(w, r)
		if !ok {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
		defer cancel()
		fail := func() { http.Error(w, "数据服务暂不可用，请稍后再试", 503) }
		switch r.Method + " " + r.URL.Path {
		case "GET /api/user/me":
			reply(w, map[string]string{"email": u.Email})
		case "GET /api/user/fields":
			fields, e := catalog.Fields(ctx, db)
			if e != nil {
				fail()
				return
			}
			reply(w, fields)
		case "POST /api/user/notes":
			var input struct{ Body string }
			if !decode(w, r, &input) {
				return
			}
			b := strings.TrimSpace(input.Body)
			if b == "" || utf8.RuneCountInString(b) > 500 || strings.ContainsRune(b, 0) {
				http.Error(w, "请输入 1 到 500 个字符", 400)
				return
			}
			_, err := db.ExecContext(ctx, "INSERT INTO pb_catalog.private_notes(owner_key,body) VALUES ($1,$2)", u.owner(), b)
			if err != nil {
				fail()
				return
			}
			w.WriteHeader(201)
		case "GET /api/user/notes":
			rows, e := db.QueryContext(ctx, "SELECT body,created FROM pb_catalog.private_notes WHERE owner_key=$1 ORDER BY id DESC LIMIT 30", u.owner())
			if e != nil {
				fail()
				return
			}
			defer rows.Close()
			notes := []Note{}
			for rows.Next() {
				var b string
				var t time.Time
				if rows.Scan(&b, &t) != nil {
					fail()
					return
				}
				notes = append(notes, Note{b, t.Format(time.RFC3339)})
			}
			if rows.Err() != nil {
				fail()
				return
			}
			reply(w, notes)
		default:
			http.NotFound(w, r)
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		origin := r.Header.Get("Origin")
		if r.Host != addr || (origin != "" && origin != "http://"+addr) || (r.Method == "POST" && (origin != "http://"+addr || r.Header.Get("X-Requested-With") != "XMLHttpRequest" || r.Header.Get("Content-Type") != "application/json")) {
			http.Error(w, "请求来源无效", 403)
			return
		}
		mux.ServeHTTP(w, r)
	})
}
func main() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	db, e := catalog.Open(ctx)
	if e != nil {
		log.Fatal(e)
	}
	defer db.Close()
	if _, e = db.ExecContext(ctx, "SELECT owner_key,kind,password_hash FROM pb_catalog.private_notes CROSS JOIN pb_catalog.accounts LIMIT 0"); e != nil {
		log.Fatal(e)
	}
	server := http.Server{Addr: addr, Handler: handler(db), ReadTimeout: 12 * time.Second, WriteTimeout: 20 * time.Second, IdleTimeout: 45 * time.Second}
	log.Print("http://", addr)
	log.Fatal(server.ListenAndServe())
}
