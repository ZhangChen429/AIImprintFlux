DO $pg$
BEGIN
IF current_database() <> 'postgres' THEN RAISE EXCEPTION 'Wrong database'; END IF;
CREATE TABLE pb_catalog.accounts (
 kind text NOT NULL DEFAULT 'user' CHECK(kind IN ('user','admin')),
 id text NOT NULL CHECK(id ~ '^[a-zA-Z0-9]+$'),
 email text NOT NULL,
 password_hash text NOT NULL CHECK(length(password_hash)=60),
 created text NOT NULL,
 verified boolean NOT NULL DEFAULT false,
 display_name text NOT NULL DEFAULT '',
 avatar text NOT NULL DEFAULT '',
 PRIMARY KEY(kind,id)
);
CREATE UNIQUE INDEX accounts_email ON pb_catalog.accounts(kind,lower(email));
GRANT SELECT, INSERT(id,email,password_hash,created) ON pb_catalog.accounts TO pb_catalog_app;
END $pg$;
