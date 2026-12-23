import { NextRequest, NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/auth'
import { getSupabase } from '@/lib/supabase'

export async function GET() {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const db = getSupabase()
  const { data, error } = await db
    .from('site_content')
    .select('key, value, page, label, updated_at')
    .order('page')
    .order('key')

  if (error) {
    if (error.code === '42P01') {
      return NextResponse.json({ error: 'migration_needed' }, { status: 503 })
    }
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ content: data ?? [] })
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV !== 'development' && !await isAdminAuthenticated()) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  }

  const body = await req.json() as { key?: string; value?: string }
  const { key, value } = body

  if (!key || typeof key !== 'string' || !/^[a-z0-9_.]+$/.test(key)) {
    return NextResponse.json({ error: 'Clé invalide' }, { status: 400 })
  }
  if (typeof value !== 'string' || value.length > 10_000) {
    return NextResponse.json({ error: 'Valeur manquante ou trop longue' }, { status: 400 })
  }

  const db = getSupabase()
  const { error } = await db
    .from('site_content')
    .update({ value })
    .eq('key', key)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
