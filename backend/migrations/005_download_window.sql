-- Download limit per order: 3 downloads within 3 days of payment, for NEW orders only.
-- Orders that already exist keep the limit that was set in Admin → Settings and never expire.
DO $$
DECLARE
  current_limit INTEGER;
BEGIN
  SELECT COALESCE((value->>'downloadLimit')::int, 10) INTO current_limit FROM settings WHERE key = 'store';
  EXECUTE format('ALTER TABLE orders ADD COLUMN download_limit INTEGER NOT NULL DEFAULT %s CHECK (download_limit > 0)', COALESCE(current_limit, 10));
END $$;
ALTER TABLE orders ALTER COLUMN download_limit SET DEFAULT 3;

-- NULL days = no time limit (orders placed before this change).
ALTER TABLE orders ADD COLUMN download_days INTEGER CHECK (download_days > 0);
ALTER TABLE orders ADD COLUMN downloads_expire_at TIMESTAMPTZ;

UPDATE settings SET value = value || '{"downloadLimit": 3, "downloadDays": 3}'::jsonb WHERE key = 'store';

-- Keep the public delivery policy true. Only the original sentence is replaced; edited pages stay as they are.
UPDATE pages SET
  body_en = replace(body_en,
    'Download links are valid for 30 days and can be renewed from Track Order.',
    'Each design can be downloaded 3 times within 3 days of payment confirmation. Please save your files. If you need more time, contact us with your order number.'),
  body_ur = replace(body_ur,
    'ڈاؤن لوڈ لنک 30 دن کے لیے کارآمد ہیں اور ٹریک آرڈر سے دوبارہ حاصل کیے جا سکتے ہیں۔',
    'ہر ڈیزائن ادائیگی کی تصدیق کے بعد 3 دن کے اندر 3 بار ڈاؤن لوڈ کیا جا سکتا ہے۔ براہ کرم اپنی فائلیں محفوظ کر لیں۔ مزید وقت درکار ہو تو اپنے آرڈر نمبر کے ساتھ ہم سے رابطہ کریں۔')
WHERE slug = 'delivery-policy'
  AND (body_en LIKE '%valid for 30 days%' OR body_ur LIKE '%30 دن کے لیے کارآمد%');
