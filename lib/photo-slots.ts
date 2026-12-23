export interface PhotoSlot {
  key: string         // content key stored in site_content: 'photo.rdv.homme'
  storageKey: string  // path in Supabase Storage bucket: 'slots/rdv-homme.jpg'
  label: string       // admin display label
  page: string        // grouping
  desc: string        // description
  fallbackUrl: string // local/Unsplash URL if not overridden
  width: number
  height: number
}

export const PHOTO_SLOTS: PhotoSlot[] = [
  // ── RDV category cards ───────────────────────────────────────────────────
  {
    key: 'photo.rdv.homme',
    storageKey: 'slots/rdv-homme.jpg',
    label: 'Homme',
    page: 'rdv',
    desc: 'Carte catégorie "Homme" dans le formulaire de réservation',
    fallbackUrl: '/rdv-homme.png',
    width: 320, height: 260,
  },
  {
    key: 'photo.rdv.femme',
    storageKey: 'slots/rdv-femme.jpg',
    label: 'Femme',
    page: 'rdv',
    desc: 'Carte catégorie "Femme" dans le formulaire de réservation',
    fallbackUrl: '/rdv-femme.png',
    width: 320, height: 260,
  },
  {
    key: 'photo.rdv.enfant',
    storageKey: 'slots/rdv-enfant.jpg',
    label: 'Enfant',
    page: 'rdv',
    desc: 'Carte catégorie "Enfant" dans le formulaire de réservation',
    fallbackUrl: '/rdv-enfant.png',
    width: 320, height: 260,
  },
  // ── Homepage gallery ─────────────────────────────────────────────────────
  {
    key: 'photo.gallery.1',
    storageKey: 'slots/gallery-1.jpg',
    label: 'Galerie 1',
    page: 'home',
    desc: 'Première photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
  {
    key: 'photo.gallery.2',
    storageKey: 'slots/gallery-2.jpg',
    label: 'Galerie 2',
    page: 'home',
    desc: 'Deuxième photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
  {
    key: 'photo.gallery.3',
    storageKey: 'slots/gallery-3.jpg',
    label: 'Galerie 3',
    page: 'home',
    desc: 'Troisième photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
  {
    key: 'photo.gallery.4',
    storageKey: 'slots/gallery-4.jpg',
    label: 'Galerie 4',
    page: 'home',
    desc: 'Quatrième photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
  {
    key: 'photo.gallery.5',
    storageKey: 'slots/gallery-5.jpg',
    label: 'Galerie 5',
    page: 'home',
    desc: 'Cinquième photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1622287162716-f311baa1a2b8?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
  {
    key: 'photo.gallery.6',
    storageKey: 'slots/gallery-6.jpg',
    label: 'Galerie 6',
    page: 'home',
    desc: 'Sixième photo de la galerie d\'accueil',
    fallbackUrl: 'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=700&h=460&q=80',
    width: 700, height: 460,
  },
]
