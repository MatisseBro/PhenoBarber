-- Migration 007: Photos & Content CMS
-- Apply manually in Supabase SQL editor after reviewing.
-- Prerequisites: Supabase Storage must be enabled on the project.

-- ── Storage bucket for site images ──────────────────────────────────────────
-- Create the bucket via the Supabase Storage API or dashboard.
-- The bucket name used in app code is: site-images
-- Set it to PUBLIC so images are accessible without auth.
--
-- Dashboard path: Storage > New bucket > Name: "site-images" > Public: ON
-- Or run:
--   INSERT INTO storage.buckets (id, name, public)
--   VALUES ('site-images', 'site-images', true)
--   ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('site-images', 'site-images', true)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for site-images bucket:
-- Public read (images are served publicly on the site)
CREATE POLICY "site_images_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'site-images');

-- Only authenticated admin can write (upload/delete)
-- Note: admin writes through server-side API with service role key,
-- which bypasses RLS. These policies protect direct client access.
CREATE POLICY "site_images_admin_insert"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'site-images' AND auth.role() = 'service_role');

CREATE POLICY "site_images_admin_delete"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'site-images' AND auth.role() = 'service_role');

-- ── Site content table (CMS) ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS site_content (
  key        TEXT PRIMARY KEY,              -- e.g. 'home.hero.title', 'home.hero.subtitle'
  value      TEXT NOT NULL DEFAULT '',
  page       TEXT NOT NULL DEFAULT 'home',  -- grouping: 'home', 'rdv', 'global'
  label      TEXT NOT NULL DEFAULT '',      -- human-readable label for the admin UI
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;

-- Only service role can read/write site_content (admin API uses service role key)
CREATE POLICY "site_content_service_role_all"
  ON site_content FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

-- Seed default content entries
INSERT INTO site_content (key, value, page, label) VALUES
  ('home.hero.title',      'Bienvenue chez PHENO & CO',           'home',   'Hero — Titre'),
  ('home.hero.subtitle',   'Votre salon de coiffure à Paris',      'home',   'Hero — Sous-titre'),
  ('home.about.text',      'Découvrez notre salon et notre équipe.','home',   'À propos — Texte'),
  ('global.phone',         '07 69 43 26 05',                       'global', 'Téléphone'),
  ('global.address',       'Paris, France',                        'global', 'Adresse'),
  ('global.instagram_url', 'https://instagram.com/phenoandco',     'global', 'Instagram — URL')
ON CONFLICT (key) DO NOTHING;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_site_content_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER site_content_updated_at
  BEFORE UPDATE ON site_content
  FOR EACH ROW EXECUTE FUNCTION update_site_content_updated_at();
