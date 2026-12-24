-- Shows the owner when an email could not be sent, and why.
ALTER TABLE contact_messages ADD COLUMN email_error TEXT;

CREATE TABLE email_health (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  last_sent_at TIMESTAMPTZ,
  last_failed_at TIMESTAMPTZ,
  last_error TEXT NOT NULL DEFAULT '',
  last_subject TEXT NOT NULL DEFAULT ''
);
INSERT INTO email_health (id) VALUES (TRUE);
