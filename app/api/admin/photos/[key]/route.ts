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

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ key: string }> }
) {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const { key } = await params
  const filename = decodeURIComponent(key)

  if (!filename || filename.includes('..') || filename.includes('/')) {
    return NextResponse.json({ error: 'Nom de fichier invalide' }, { status: 400 })
  }

  const res = await fetch(storageUrl('/object'), {
    method: 'DELETE',
    headers: { ...storageHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [`${BUCKET}/${filename}`] }),
  })

  if (!res.ok) {
    const err = await res.text()
    return NextResponse.json({ error: `Suppression échouée: ${err}` }, { status: 502 })
  }

  return new NextResponse(null, { status: 204 })
}
