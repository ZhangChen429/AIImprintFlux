package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"local/pocketbaseapp/backend/internal/catalog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestLocalAccounts(t *testing.T) {
	if os.Getenv("PB_TEST_LOCAL") != "yes" {
		t.Skip("opt in to local integration tests")
	}
	ctx := context.Background()
	db, e := catalog.Open(ctx)
	if e != nil {
		t.Fatal(e)
	}
	defer db.Close()
	tx, e := db.BeginTx(ctx, nil)
	if e != nil {
		t.Fatal(e)
	}
	defer tx.Rollback()
	h := handler(tx)
	call := func(method, path, body string, c *http.Cookie, status int) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRequest(method, "http://"+addr+"/api/user/"+path, strings.NewReader(body))
		r.Header.Set("Origin", "http://"+addr)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Requested-With", "XMLHttpRequest")
		if c != nil {
			r.AddCookie(c)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%s %s got %d expected %d", method, path, w.Code, status)
		}
		if strings.Contains(w.Body.String(), "\"token\"") {
			t.Fatal("token leak")
		}
		return w
	}
	register := func() (*http.Cookie, string) {
		email := "check" + strings.ToLower(rand.Text()) + "@example.com"
		pwd := rand.Text()
		input, _ := json.Marshal(map[string]string{"email": email, "password": pwd, "confirm": pwd})
		resp := call("POST", "register", string(input), nil, 200)
		call("POST", "register", string(input), nil, 400)
		c := resp.Result().Cookies()[0]
		if !c.HttpOnly || c.SameSite != http.SameSiteStrictMode {
			t.Fatal("cookie flags")
		}
		return c, string(input)
	}
	call("GET", "notes", "", nil, 401)
	call("GET", "fields", "", nil, 401)
	call("POST", "notes", "{}", nil, 401)
	call("GET", "world/", "", nil, 303)
	call("GET", "world/gate.glb", "", nil, 401)
	a, credentials := register()
	call("GET", "world/", "", a, 200)
	call("POST", "register", `{"email":"someone@example.com","password":"12345678","confirm":"12345678","kind":"admin"}`, nil, 400)
	for _, path := range []string{"login", "overview"} {
		method := "POST"
		if path == "overview" {
			method = "GET"
		}
		r := httptest.NewRequest(method, "http://"+addr+"/api/admin/"+path, strings.NewReader(credentials))
		r.Header.Set("Origin", "http://"+addr)
		r.Header.Set("Content-Type", "application/json")
		r.Header.Set("X-Requested-With", "XMLHttpRequest")
		r.AddCookie(a)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 401 {
			t.Fatal("admin isolation", w.Code)
		}
	}
	call("GET", "world/gate.glb", "", a, 200)
	b, _ := register()
	call("GET", "me", "", a, 200)
	call("GET", "fields", "", a, 200)
	call("POST", "notes", `{"body":"甲的便签","owner_key":"forged"}`, a, 400)
	call("POST", "notes", `{"body":"甲的便签"}`, a, 201)
	call("POST", "notes", `{"body":"乙的便签"}`, b, 201)
	for c, expected := range map[*http.Cookie]string{a: "甲的便签", b: "乙的便签"} {
		var notes []Note
		if json.Unmarshal(call("GET", "notes", "", c, 200).Body.Bytes(), &notes) != nil || len(notes) != 1 || notes[0].Body != expected {
			t.Fatal("isolation failed")
		}
	}
	call("POST", "logout", "{}", a, 204)
	call("GET", "notes", "", a, 401)
	call("GET", "world/", "", a, 303)
	call("GET", "world/gate.glb", "", a, 401)
	var bad map[string]string
	json.Unmarshal([]byte(credentials), &bad)
	bad["password"] = rand.Text()
	invalid, _ := json.Marshal(bad)
	call("POST", "login", string(invalid), nil, 401)
	again := call("POST", "login", credentials, nil, 200).Result().Cookies()[0]
	if again.Value == a.Value || !strings.Contains(call("GET", "notes", "", again, 200).Body.String(), "甲的便签") {
		t.Fatal("login continuity")
	}
	call("POST", "logout", "{}", again, 204)
	call("POST", "logout", "{}", b, 204)
	if err := tx.Rollback(); err != nil {
		t.Fatal(err)
	}
	t.Log("registration, login, bad password, logout, isolation, rollback all passed")
}
