-- Visual fingerprints of design pictures, used by "search by picture".
CREATE TABLE product_image_index (
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image TEXT NOT NULL,
  version INTEGER NOT NULL,
  features BYTEA NOT NULL,
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (product_id, image)
);
