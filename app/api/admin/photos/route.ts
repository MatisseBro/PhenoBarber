import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/auth'

const BUCKET = 'site-images'

function storageUrl(path: string) {
  const base = process.env.SUPABASE_URL?.replace(/\/$/, '')
  return `${base}/storage/v1${path}`
}

function storageHeaders() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
  }
}

export async function GET() {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const res = await fetch(storageUrl(`/object/list/${BUCKET}`), {
    method: 'POST',
    headers: { ...storageHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: '', limit: 200, offset: 0, sortBy: { column: 'created_at', order: 'desc' } }),
  })

  if (!res.ok) {
    const err = await res.text()
    return NextResponse.json({ error: `Storage list failed: ${err}` }, { status: 502 })
  }

  const files = await res.json() as Array<{ name: string; metadata: { size: number; mimetype: string; lastModified: string } }>
  const base = process.env.SUPABASE_URL?.replace(/\/$/, '')

  const photos = files
    .filter(f => f.name && !f.name.endsWith('/'))
    .map(f => ({
      key: f.name,
      url: `${base}/storage/v1/object/public/${BUCKET}/${f.name}`,
      size: f.metadata?.size ?? 0,
      mimeType: f.metadata?.mimetype ?? '',
      updatedAt: f.metadata?.lastModified ?? '',
    }))

  return NextResponse.json({ photos })
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const form = await req.formData()
  const file = form.get('file')
  if (!file || !(file instanceof Blob)) {
    return NextResponse.json({ error: 'Fichier manquant' }, { status: 400 })
  }

  const rawName = form.get('filename')
  const filename = typeof rawName === 'string' && rawName.trim()
    ? rawName.trim().replace(/[^a-zA-Z0-9._-]/g, '_')
    : `photo_${Date.now()}.${file.type.split('/')[1] ?? 'jpg'}`

  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(file.type)) {
    return NextResponse.json({ error: 'Type de fichier non autorisé (JPEG, PNG, WebP, GIF, AVIF)' }, { status: 415 })
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'Fichier trop volumineux (max 10 Mo)' }, { status: 413 })
  }

  const res = await fetch(storageUrl(`/object/${BUCKET}/${filename}`), {
    method: 'POST',
    headers: {
      ...storageHeaders(),
      'Content-Type': file.type,
      'x-upsert': 'false',
    },
    body: await file.arrayBuffer(),
  })

  if (!res.ok) {
    const err = await res.text()
    return NextResponse.json({ error: `Upload échoué: ${err}` }, { status: 502 })
  }

  const base = process.env.SUPABASE_URL?.replace(/\/$/, '')
  return NextResponse.json({
    key: filename,
    url: `${base}/storage/v1/object/public/${BUCKET}/${filename}`,
  }, { status: 201 })
}
