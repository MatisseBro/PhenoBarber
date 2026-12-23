import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { enforceRateLimit } from '@/lib/rate-limit'

export async function GET(req: Request) {
  if (!await enforceRateLimit(req, { namespace: 'client-search', limit: 20, windowSeconds: 3600 })) {
    return NextResponse.json({ clients: [] }, { status: 429 })
  }

  const { searchParams } = new URL(req.url)
  const q = (searchParams.get('q') ?? '').trim()

  if (q.length < 2) return NextResponse.json({ clients: [] })

  try {
    const db = getSupabase()
    const { data, error } = await db
      .from('rdv_bookings')
      .select('nom, categorie, prestation_label, created_at')
      .ilike('nom', `%${q}%`)
      .order('created_at', { ascending: false })
      .limit(40)

    if (error) throw error

    type Row = { nom: string; categorie: string; prestation_label: string }
    const seen = new Set<string>()
    const clients: { nomClient: string; categorie: string; prestationLabel: string }[] = []

    for (const row of ((data ?? []) as Row[])) {
      const name = (row.nom ?? '').trim()
      if (!name) continue
      const key = name.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      clients.push({ nomClient: name, categorie: row.categorie ?? '', prestationLabel: row.prestation_label ?? '' })
      if (clients.length >= 8) break
    }

    return NextResponse.json({ clients })
  } catch {
    return NextResponse.json({ clients: [] })
  }
}
