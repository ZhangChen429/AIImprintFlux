package catalog

import (
	"context"
	"database/sql"
	"errors"
	_ "github.com/lib/pq"
	"golang.org/x/sys/windows"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"unsafe"
)

func Open(ctx context.Context) (*sql.DB, error) {
	port := os.Getenv("PB_PG_PORT")
	if port == "" {
		port = "5432"
	}
	n, err := strconv.ParseUint(port, 10, 16)
	if err != nil || n == 0 || strconv.FormatUint(n, 10) != port {
		return nil, errors.New("invalid PB_PG_PORT")
	}
	credential := "catalog.dpapi"
	if port != "5432" {
		credential = "catalog-" + port + ".dpapi"
	}
	b, err := os.ReadFile(filepath.Join(os.Getenv("LOCALAPPDATA"), "PocketBaseCatalog", credential))
	if err != nil || len(b) == 0 {
		return nil, errors.New("missing local DPAPI credential")
	}
	in := windows.DataBlob{Size: uint32(len(b)), Data: &b[0]}
	var out windows.DataBlob
	if err = windows.CryptUnprotectData(&in, nil, nil, 0, nil, 1, &out); err != nil {
		return nil, err
	}
	defer windows.LocalFree(windows.Handle(unsafe.Pointer(out.Data)))
	raw := unsafe.Slice(out.Data, out.Size)
	defer clear(raw)
	dsn := url.URL{Scheme: "postgres", Host: "127.0.0.1:" + port, Path: "/postgres", User: url.UserPassword("pb_catalog_app", string(raw)), RawQuery: "application_name=pb_catalog&sslmode=disable&connect_timeout=3"}
	db, err := sql.Open("postgres", dsn.String())
	if err != nil {
		return nil, errors.New("connection settings invalid")
	}
	db.SetMaxOpenConns(3)
	if err = db.PingContext(ctx); err != nil {
		db.Close()
		return nil, err
	}
	return db, nil
}

type Field struct {
	Collection, Name, Type string
	Required               bool
}

type Store interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
	ExecContext(context.Context, string, ...any) (sql.Result, error)
}

func Fields(ctx context.Context, db Store) ([]Field, error) {
	rows, e := db.QueryContext(ctx, "SELECT collection,field_name,field_type,required FROM pb_catalog.fields ORDER BY collection,field_name")
	if e != nil {
		return nil, e
	}
	defer rows.Close()
	fields := []Field{}
	for rows.Next() {
		var f Field
		if e = rows.Scan(&f.Collection, &f.Name, &f.Type, &f.Required); e != nil {
			return nil, e
		}
		fields = append(fields, f)
	}
	return fields, rows.Err()
}
