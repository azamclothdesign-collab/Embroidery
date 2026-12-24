-- File format labels are managed in Admin instead of being fixed in code.
CREATE TABLE design_formats (
  code TEXT PRIMARY KEY CHECK (code ~ '^[A-Z0-9]{2,8}$'),
  is_builtin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO design_formats (code, is_builtin) VALUES ('DST', TRUE), ('EMB', TRUE);
