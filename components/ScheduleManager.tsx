'use client'

import { useState, useEffect, useCallback } from 'react'
import type { FullSchedule, ScheduleClosure, ScheduleBlock } from '@/lib/schedule-types'
import { ALL_SLOTS, DAY_LABELS } from '@/lib/schedule-types'
import ConfirmDialog from '@/components/ConfirmDialog'

type ScheduleConfirmation =
  | { kind: 'schedule' }
  | { kind: 'closures'; dates: string[]; label: string }
  | { kind: 'block'; id: string; label: string }

const MONTH_NAMES = [
  'Janvier','Février','Mars','Avril','Mai','Juin',
  'Juillet','Août','Septembre','Octobre','Novembre','Décembre',
]
const DAY_HEADERS = ['Lun','Mar','Mer','Jeu','Ven','Sam','Dim']

function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
}

function calendarGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1).getDay() // 0=Sun
  const offset = first === 0 ? 6 : first - 1 // Mon-based offset
  const days = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = Array(offset).fill(null)
  for (let d = 1; d <= days; d++) cells.push(isoDate(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

function fmtDateFr(d: string) {
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function fmtDateLong(d: string) {
  const dt = new Date(`${d}T12:00:00`)
  return dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export default function ScheduleManager() {
  const [schedule, setSchedule] = useState<FullSchedule | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmation, setConfirmation] = useState<ScheduleConfirmation | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // Calendar nav
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  // Week config panel open/closed
  const [configOpen, setConfigOpen] = useState(false)

  // Local week config edits
  const [openDays, setOpenDays] = useState<number[]>([])
  const [slots, setSlots] = useState<string[]>([])

  // Day-level add forms
  const [closReason, setClosReason] = useState('')
  const [blkSlots, setBlkSlots] = useState<string[]>([])
  const [blkReason, setBlkReason] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/schedule')
      if (!res.ok) throw new Error()
      const data: FullSchedule = await res.json()
      setSchedule(data)
      setOpenDays(data.config.openDays)
      setSlots(data.config.slots)
      setLoadError(false)
    } catch { setLoadError(true) }
  }, [])

  useEffect(() => { load() }, [load])

  function showToast(msg: string) {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }

  // ── Day status helpers ───────────────────────────────────────────────────────
  function getClosure(date: string): ScheduleClosure | undefined {
    return schedule?.closures.find(c => c.date === date)
  }
  function getDayBlocks(date: string): ScheduleBlock[] {
    return schedule?.blocks.filter(b => b.date === date) ?? []
  }
  function isOpenDay(date: string): boolean {
    if (!schedule) return false
    const dow = new Date(`${date}T12:00:00`).getDay() // 0=Sun
    return schedule.config.openDays.includes(dow)
  }

  // ── API actions ──────────────────────────────────────────────────────────────
  async function saveConfig() {
    setSaving(true)
    try {
      const res = await fetch('/api/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openDays, slots }),
      })
      if (!res.ok) throw new Error()
      await load()
      showToast('Horaires enregistrés')
      setConfigOpen(false)
    } finally { setSaving(false) }
  }

  async function addClosure(date: string) {
    const res = await fetch('/api/schedule/closures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, reason: closReason }),
    })
    if (!res.ok) { showToast('Impossible d\'ajouter cette fermeture'); return }
    setClosReason('')
    await load()
    showToast('Journée fermée')
  }

  async function deleteClosure(date: string) {
    const res = await fetch(`/api/schedule/closures/${date}`, { method: 'DELETE' })
    if (!res.ok) throw new Error()
  }

  async function addBlock(date: string) {
    if (blkSlots.length === 0) return
    const responses = await Promise.all(blkSlots.map(slot =>
      fetch('/api/schedule/blocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, slot, reason: blkReason }),
      })
    ))
    if (responses.some(r => !r.ok)) { showToast('Impossible de bloquer ces créneaux'); return }
    setBlkSlots([]); setBlkReason('')
    await load()
    showToast(`${blkSlots.length} créneau${blkSlots.length > 1 ? 'x' : ''} bloqué${blkSlots.length > 1 ? 's' : ''}`)
  }

  async function deleteBlock(id: string) {
    const res = await fetch(`/api/schedule/blocks/${id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error()
    await load()
  }

  async function applyConfirmation() {
    if (!confirmation || confirming) return
    setConfirming(true)
    try {
      if (confirmation.kind === 'schedule') {
        await saveConfig()
        setConfirmation(null)
      } else if (confirmation.kind === 'closures') {
        await Promise.all(confirmation.dates.map(deleteClosure))
        await load()
        showToast('Fermeture supprimée')
        setConfirmation(null)
      } else {
        await deleteBlock(confirmation.id)
        showToast('Créneau débloqué')
        setConfirmation(null)
      }
    } catch {
      showToast('La modification n\'a pas pu être enregistrée')
    } finally {
      setConfirming(false)
    }
  }

  // ── Prev / next month ────────────────────────────────────────────────────────
  function prevMonth() {
    if (viewMonth === 0) { setViewYear(y => y - 1); setViewMonth(11) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewYear(y => y + 1); setViewMonth(0) }
    else setViewMonth(m => m + 1)
  }

  if (!schedule && loadError) return (
    <div className="res-card" role="alert">
      <p>Impossible de charger le planning.</p>
      <button className="btn btn-primary btn-sm" onClick={load}>Réessayer</button>
    </div>
  )
  if (!schedule) return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
      <span className="spinner" style={{ width: 28, height: 28, borderWidth: 3 }} />
    </div>
  )

  const todayIso = isoDate(today.getFullYear(), today.getMonth(), today.getDate())
  const cells = calendarGrid(viewYear, viewMonth)

  const selClosure = selectedDate ? getClosure(selectedDate) : undefined
  const selBlocks = selectedDate ? getDayBlocks(selectedDate) : []
  const selIsOpenDay = selectedDate ? isOpenDay(selectedDate) : false
  const selIsPast = selectedDate ? selectedDate < todayIso : false

  return (
    <div className="sm-root">

      {confirmation && (
        <ConfirmDialog
          title={confirmation.kind === 'schedule' ? 'Appliquer ce planning ?' : confirmation.kind === 'closures' ? 'Supprimer cette fermeture ?' : 'Débloquer ce créneau ?'}
          description={
            confirmation.kind === 'schedule'
              ? 'Cette grille hebdomadaire s\'appliquera aux nouveaux créneaux pour toutes les dates futures. Les rendez-vous déjà enregistrés restent inchangés.'
              : confirmation.kind === 'closures'
                ? `La fermeture du ${confirmation.label} sera retirée. Les clients pourront à nouveau réserver.`
                : `Le blocage du ${confirmation.label} sera retiré. Ce créneau pourra à nouveau être réservé.`
          }
          confirmLabel={confirmation.kind === 'schedule' ? 'Appliquer le planning' : 'Confirmer'}
          destructive={confirmation.kind !== 'schedule'}
          onConfirm={applyConfirmation}
          onCancel={() => setConfirmation(null)}
        />
      )}

      {toast && (
        <div className="sm-toast">
          <span>✓</span> {toast}
        </div>
      )}

      {/* ── WEEK CONFIG PANEL ─────────────────────────────────────────── */}
      <div className={`sm-config-wrap${configOpen ? ' is-open' : ''}`}>
        <button className="sm-config-toggle" onClick={() => setConfigOpen(o => !o)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a9 9 0 0 1 0 14.14M4.93 4.93a9 9 0 0 0 0 14.14"/>
          </svg>
          Horaires hebdomadaires
          <span className="sm-config-toggle-hint">{openDays.length} jour{openDays.length !== 1 ? 's' : ''} · {slots.length} créneau{slots.length !== 1 ? 'x' : ''}</span>
          <svg className={`sm-config-chevron${configOpen ? ' open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6"/>
          </svg>
        </button>

        {configOpen && (
          <div className="sm-config-body">
            <p className="sm-config-info">
              Ce planning hebdomadaire permanent définit les créneaux proposés à la réservation pour toutes les dates futures. Utilisez le calendrier ci-dessous pour fermer un jour précis ou bloquer un créneau.
            </p>

            <div className="sm-config-section">
              <div className="sm-config-label">Jours d&apos;ouverture</div>
              <div className="sm-day-pills">
                {DAY_LABELS.map((label, i) => {
                  const on = openDays.includes(i)
                  return (
                    <button key={i} className={`sm-day-pill${on ? ' on' : ''}`}
                      onClick={() => setOpenDays(prev => on ? prev.filter(x => x !== i) : [...prev, i].sort())}>
                      {label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="sm-config-section">
              <div className="sm-config-label">Créneaux disponibles</div>
              <div className="sm-slot-grid">
                {ALL_SLOTS.map(s => {
                  const on = slots.includes(s)
                  return (
                    <button key={s} className={`sm-slot-btn${on ? ' on' : ''}`}
                      onClick={() => setSlots(prev => on ? prev.filter(x => x !== s) : [...prev, s].sort())}>
                      {s}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              className="dashboard-button dashboard-button-primary"
              onClick={() => setConfirmation({ kind: 'schedule' })}
              disabled={saving}
            >
              {saving ? 'Sauvegarde…' : '✓ Sauvegarder les horaires'}
            </button>
          </div>
        )}
      </div>

      {/* ── MAIN CALENDAR + PANEL ─────────────────────────────────────── */}
      <div className="sm-layout">

        {/* Calendar */}
        <div className="sm-cal">
          <div className="sm-cal-nav">
            <button className="sm-cal-nav-btn" onClick={prevMonth} aria-label="Mois précédent">‹</button>
            <span className="sm-cal-month">{MONTH_NAMES[viewMonth]} {viewYear}</span>
            <button className="sm-cal-nav-btn" onClick={nextMonth} aria-label="Mois suivant">›</button>
          </div>

          <div className="sm-cal-grid">
            {DAY_HEADERS.map(h => (
              <div key={h} className="sm-cal-dh">{h}</div>
            ))}
            {cells.map((date, idx) => {
              if (!date) return <div key={idx} className="sm-cal-empty" />
              const closure = getClosure(date)
              const blocks = getDayBlocks(date)
              const openDay = isOpenDay(date)
              const isToday = date === todayIso
              const isPast = date < todayIso
              const isSelected = date === selectedDate

              let dayClass = 'sm-cal-day'
              if (isPast) dayClass += ' past'
              if (isToday) dayClass += ' today'
              if (isSelected) dayClass += ' selected'
              if (closure) dayClass += ' closed'
              else if (!openDay) dayClass += ' off'
              else if (blocks.length > 0) dayClass += ' has-blocks'
              else dayClass += ' open'

              return (
                <button
                  key={date}
                  className={dayClass}
                  onClick={() => setSelectedDate(date === selectedDate ? null : date)}
                  aria-label={`${fmtDateLong(date)}${closure ? ' — Fermé' : blocks.length > 0 ? ` — ${blocks.length} créneau(x) bloqué(s)` : ''}`}
                  aria-pressed={isSelected}
                >
                  <span className="sm-cal-day-num">{parseInt(date.slice(8))}</span>
                  {closure && <span className="sm-cal-dot dot-closed" />}
                  {!closure && blocks.length > 0 && <span className="sm-cal-dot dot-block" />}
                </button>
              )
            })}
          </div>

          {/* Legend */}
          <div className="sm-legend">
            <span className="sm-legend-item"><i className="sm-legend-dot open" />Ouvert</span>
            <span className="sm-legend-item"><i className="sm-legend-dot off" />Fermé habituellement</span>
            <span className="sm-legend-item"><i className="sm-legend-dot closed" />Fermeture exceptionnelle</span>
            <span className="sm-legend-item"><i className="sm-legend-dot block" />Créneau bloqué</span>
          </div>
        </div>

        {/* Day panel */}
        <div className="sm-panel">
          {!selectedDate ? (
            <div className="sm-panel-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>
              </svg>
              <p>Sélectionnez un jour sur le calendrier pour le gérer.</p>
            </div>
          ) : (
            <div className="sm-panel-day">
              <div className="sm-panel-date">
                {fmtDateLong(selectedDate)}
                {selIsPast && <span className="sm-panel-past-badge">Passé</span>}
              </div>

              {/* Closure status */}
              {selClosure ? (
                <div className="sm-panel-section">
                  <div className="sm-closure-active">
                    <div className="sm-closure-icon">🔒</div>
                    <div>
                      <div className="sm-closure-title">Journée fermée</div>
                      {selClosure.reason && <div className="sm-closure-reason">{selClosure.reason}</div>}
                    </div>
                    <button
                      className="sm-panel-remove-btn"
                      onClick={() => setConfirmation({ kind: 'closures', dates: [selectedDate], label: fmtDateFr(selectedDate) })}
                    >
                      Rouvrir
                    </button>
                  </div>
                </div>
              ) : !selIsPast ? (
                <div className="sm-panel-section">
                  <div className="sm-panel-section-label">Fermer ce jour</div>
                  <div className="sm-panel-row">
                    <input
                      className="sm-input"
                      type="text"
                      placeholder="Motif (ex : Vacances)"
                      value={closReason}
                      onChange={e => setClosReason(e.target.value)}
                    />
                    <button
                      className="sm-panel-add-btn sm-panel-add-btn--danger"
                      onClick={() => addClosure(selectedDate)}
                    >
                      Fermer
                    </button>
                  </div>
                </div>
              ) : null}

              {/* Blocked slots */}
              {!selClosure && (
                <>
                  {selBlocks.length > 0 && (
                    <div className="sm-panel-section">
                      <div className="sm-panel-section-label">Créneaux bloqués</div>
                      <div className="sm-block-list">
                        {selBlocks.map(b => (
                          <div key={b.id} className="sm-block-item">
                            <span className="sm-block-slot">{b.slot}</span>
                            {b.reason && <span className="sm-block-reason">{b.reason}</span>}
                            <button
                              className="sm-block-remove"
                              onClick={() => setConfirmation({ kind: 'block', id: b.id, label: `${fmtDateFr(selectedDate)} à ${b.slot}` })}
                              aria-label={`Débloquer ${b.slot}`}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {!selIsPast && (
                    <div className="sm-panel-section">
                      <div className="sm-panel-section-label">
                        Bloquer des créneaux
                        {blkSlots.length > 0 && (
                          <span className="sm-slot-count">{blkSlots.length} sélectionné{blkSlots.length > 1 ? 's' : ''}</span>
                        )}
                      </div>
                      <div className="sm-slot-picker">
                        {(selIsOpenDay ? slots : ALL_SLOTS).map(s => {
                          const alreadyBlocked = selBlocks.some(b => b.slot === s)
                          const sel = blkSlots.includes(s)
                          return (
                            <button
                              key={s}
                              className={`sm-slot-pick-btn${sel ? ' sel' : ''}${alreadyBlocked ? ' blocked' : ''}`}
                              onClick={() => !alreadyBlocked && setBlkSlots(prev => sel ? prev.filter(x => x !== s) : [...prev, s])}
                              disabled={alreadyBlocked}
                              title={alreadyBlocked ? 'Déjà bloqué' : undefined}
                            >
                              {s}
                            </button>
                          )
                        })}
                      </div>
                      <input
                        className="sm-input"
                        type="text"
                        placeholder="Motif (ex : RDV perso)"
                        value={blkReason}
                        onChange={e => setBlkReason(e.target.value)}
                        style={{ marginTop: '.5rem' }}
                      />
                      <button
                        className="sm-panel-add-btn"
                        onClick={() => addBlock(selectedDate)}
                        disabled={blkSlots.length === 0}
                        style={{ marginTop: '.5rem' }}
                      >
                        Bloquer {blkSlots.length > 0 ? `${blkSlots.length} créneau${blkSlots.length > 1 ? 'x' : ''}` : 'les créneaux'}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Info when day is habitually closed */}
              {!selClosure && !selIsOpenDay && (
                <div className="sm-panel-info">
                  Ce jour est fermé selon les horaires hebdomadaires. Vous pouvez quand même bloquer des créneaux si nécessaire.
                </div>
              )}
            </div>
          )}
        </div>

      </div>

      {/* ── UPCOMING CLOSURES LIST ────────────────────────────────────── */}
      {schedule.closures.filter(c => c.date >= todayIso).length > 0 && (
        <div className="sm-upcoming">
          <div className="sm-upcoming-title">Prochaines fermetures</div>
          <div className="sm-upcoming-list">
            {schedule.closures
              .filter(c => c.date >= todayIso)
              .sort((a, b) => a.date.localeCompare(b.date))
              .map(c => (
                <div key={c.date} className="sm-upcoming-item">
                  <span className="sm-upcoming-date">{fmtDateFr(c.date)}</span>
                  {c.reason && <span className="sm-upcoming-reason">{c.reason}</span>}
                  <button
                    className="sm-upcoming-remove"
                    onClick={() => setConfirmation({ kind: 'closures', dates: [c.date], label: fmtDateFr(c.date) })}
                  >
                    ✕
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

    </div>
  )
}
