DO $notes$
BEGIN
CREATE TABLE pb_catalog.private_notes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 owner_key text NOT NULL,
 body text NOT NULL CHECK(length(body) BETWEEN 1 AND 500),
 created timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX private_notes_owner_idx ON pb_catalog.private_notes(owner_key,id DESC);
GRANT SELECT,INSERT ON pb_catalog.private_notes TO pb_catalog_app;
END
$notes$;
