// Cron journalier : envoie les rappels J-1 et les relances marketing.
// Exécuté à 16h UTC = 17h Paris (hiver) / 18h Paris (été).

const TIMEOUT_MS = 25_000

const remindersCron = async () => {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  const cronSecret = process.env.CRON_SECRET
  if (!siteUrl || !cronSecret) throw new Error('Reminders cron: NEXT_PUBLIC_SITE_URL ou CRON_SECRET manquant')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(new URL('/api/cron/reminders', siteUrl), {
      method: 'POST',
      headers: { authorization: `Bearer ${cronSecret}` },
      signal: controller.signal,
    })
    if (!res.ok) throw new Error(`Reminders cron: HTTP ${res.status}`)
    return new Response(null, { status: 204 })
  } finally {
    clearTimeout(timer)
  }
}

export default remindersCron

export const config = {
  schedule: '0 16 * * *',
}
