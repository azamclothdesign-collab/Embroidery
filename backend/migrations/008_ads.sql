-- Homepage ad box, managed from Admin → Ads.
CREATE TABLE ads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
  image TEXT NOT NULL,
  wide_image TEXT,
  link_url TEXT NOT NULL DEFAULT '',
  seconds INTEGER NOT NULL DEFAULT 6 CHECK (seconds BETWEEN 2 AND 60),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER ads_updated BEFORE UPDATE ON ads FOR EACH ROW EXECUTE FUNCTION set_updated_at();
