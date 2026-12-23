import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/auth'
import { getSupabase } from '@/lib/supabase'
import { PHOTO_SLOTS } from '@/lib/photo-slots'

const BUCKET = 'site-images'

function storageUrl(path: string) {
  return `${process.env.SUPABASE_URL?.replace(/\/$/, '')}/storage/v1${path}`
}

function storageHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return { apikey: key, Authorization: `Bearer ${key}` }
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const form = await req.formData()
  const slotKey = form.get('slotKey')
  const file = form.get('file')

  if (typeof slotKey !== 'string') {
    return NextResponse.json({ error: 'Paramètre slotKey manquant' }, { status: 400 })
  }

  const slot = PHOTO_SLOTS.find(s => s.key === slotKey)
  if (!slot) {
    return NextResponse.json({ error: 'Emplacement inconnu' }, { status: 400 })
  }

  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ error: 'Fichier manquant' }, { status: 400 })
  }

  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type)) {
    return NextResponse.json({ error: 'Type non autorisé (JPEG, PNG, WebP, GIF, AVIF)' }, { status: 415 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'Fichier trop volumineux (max 10 Mo)' }, { status: 413 })
  }

  // Upload to Storage with upsert (overwrites existing)
  const uploadRes = await fetch(storageUrl(`/object/${BUCKET}/${slot.storageKey}`), {
    method: 'POST',
    headers: {
      ...storageHeaders(),
      'Content-Type': file.type,
      'x-upsert': 'true',
    },
    body: await file.arrayBuffer(),
  })

  if (!uploadRes.ok) {
    const err = await uploadRes.text()
    return NextResponse.json({ error: `Upload échoué: ${err}` }, { status: 502 })
  }

  const base = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const publicUrl = `${base}/storage/v1/object/public/${BUCKET}/${slot.storageKey}`

  // Save URL to site_content (upsert)
  const db = getSupabase()
  const { error: dbError } = await db.from('site_content').upsert({
    key: slot.key,
    value: publicUrl,
    page: slot.page,
    label: slot.label,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'key' })

  if (dbError) {
    return NextResponse.json({ error: `DB update failed: ${dbError.message}` }, { status: 500 })
  }

  return NextResponse.json({ ok: true, url: publicUrl }, { status: 200 })
}
