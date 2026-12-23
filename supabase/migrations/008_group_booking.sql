-- ============================================================
-- PHENO&CO — Migration 008 : Support réservations de groupe
-- À exécuter dans Supabase > SQL Editor
-- ============================================================
--
-- Ajoute deux colonnes à rdv_bookings pour lier les lignes
-- d'une même réservation de groupe entre elles :
--
--   group_id     → UUID partagé par toutes les personnes du groupe
--   person_label → Étiquette lisible ("Personne 1", "Personne 2"…)
--
-- Les colonnes sont NULL pour les réservations individuelles
-- (compatibilité descendante totale, aucune donnée existante touchée).
-- ============================================================

alter table rdv_bookings
  add column if not exists group_id     text,
  add column if not exists person_label text;

-- Index pour les requêtes de groupement (cron rappels, notifications)
create index if not exists rdv_bookings_group_id_idx
  on rdv_bookings (group_id)
  where group_id is not null;
