-- psql only. Run once as database administrator against a NEW postgres database.
\set ON_ERROR_STOP on
BEGIN;
CREATE ROLE pb_catalog_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT CONNECT ON DATABASE postgres TO pb_catalog_app;
CREATE SCHEMA pb_catalog;
GRANT USAGE ON SCHEMA pb_catalog TO pb_catalog_app;
CREATE TABLE pb_catalog.fields (
    collection text NOT NULL,
    field_name text NOT NULL,
    field_type text NOT NULL,
    required boolean NOT NULL,
    PRIMARY KEY (collection, field_name)
);
GRANT SELECT ON pb_catalog.fields TO pb_catalog_app;
INSERT INTO pb_catalog.fields VALUES
    ('users','email','email',true),
    ('private_notes','body','text',true);
\ir migrations/accounts.sql
\ir migrations/private_notes.sql
COMMIT;
