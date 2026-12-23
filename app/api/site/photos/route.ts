import { NextResponse } from 'next/server'
import { getSupabase } from '@/lib/supabase'
import { PHOTO_SLOTS } from '@/lib/photo-slots'

// Public endpoint — returns current URLs for all photo slots.
// Falls back to static/Unsplash URLs if no override is stored.
export async function GET() {
  const photos: Record<string, string> = {}

  // Start with fallback values
  for (const slot of PHOTO_SLOTS) {
    const shortKey = slot.key.replace('photo.', '')
    photos[shortKey] = slot.fallbackUrl
  }

  // Try to load overrides from site_content
  try {
    const db = getSupabase()
    const { data } = await db
      .from('site_content')
      .select('key, value')
      .like('key', 'photo.%')
    if (data) {
      for (const row of data) {
        if (row.value) {
          const shortKey = row.key.replace('photo.', '')
          photos[shortKey] = row.value
        }
      }
    }
  } catch {
    // DB unavailable — return fallbacks (non-fatal)
  }

  return NextResponse.json({ photos }, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  })
}
