"use client";

import { useState, useMemo } from "react";
import type { RdvBooking, RdvStatus } from "@/lib/rdv-types";

type AgendaView = "month" | "week" | "day" | "list";

const MONTH_NAMES = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];
const DAY_SHORT = ["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"];
const DAY_FULL  = ["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"];

const STATUS_COLOR: Record<RdvStatus, string> = {
  pending:   "var(--dashboard-gold)",
  confirmed: "var(--dashboard-green)",
  cancelled: "var(--dashboard-red)",
};
const STATUS_BG: Record<RdvStatus, string> = {
  pending:   "rgba(221,188,117,.15)",
  confirmed: "rgba(167,214,196,.12)",
  cancelled: "rgba(255,181,172,.1)",
};
const STATUS_LABEL: Record<RdvStatus, string> = {
  pending: "En attente", confirmed: "Confirmé", cancelled: "Annulé",
};

function isoDate(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
}
function parseDate(d: string): Date { return new Date(`${d}T12:00:00`); }
function addDays(d: string, n: number): string {
  const dt = new Date(`${d}T12:00:00`);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
}
function startOfWeek(d: string): string {
  const dt = parseDate(d);
  const dow = dt.getDay(); // 0=Sun
  const offset = dow === 0 ? -6 : 1 - dow;
  dt.setDate(dt.getDate() + offset);
  return dt.toISOString().slice(0, 10);
}
function fmtShort(d: string) {
  const dt = parseDate(d);
  return `${dt.getDate()} ${MONTH_NAMES[dt.getMonth()].slice(0,3)}`;
}
function fmtLong(d: string) {
  const dt = parseDate(d);
  return `${DAY_FULL[dt.getDay()]} ${dt.getDate()} ${MONTH_NAMES[dt.getMonth()]} ${dt.getFullYear()}`;
}

interface Props {
  bookings: RdvBooking[];
  onStatusChange: (id: string, status: RdvStatus) => void;
  filterStatus: RdvStatus | "all";
  searchQuery: string;
  children?: React.ReactNode; // list children (existing list view content)
}

export default function AdminAgendaView({ bookings, onStatusChange, filterStatus, searchQuery, children }: Props) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [view, setView] = useState<AgendaView>("list");
  const [focusDate, setFocusDate] = useState(todayIso);

  const focusDt = parseDate(focusDate);
  const focusYear = focusDt.getFullYear();
  const focusMonth = focusDt.getMonth();

  // Filter bookings for current view context
  const activeBookings = useMemo(() =>
    bookings.filter(b =>
      (filterStatus === "all" || b.status === filterStatus) &&
      (!searchQuery || b.nom.toLowerCase().includes(searchQuery.toLowerCase()) || b.telephone.includes(searchQuery))
    ),
    [bookings, filterStatus, searchQuery]
  );

  // ── NAV ──────────────────────────────────────────────────────────────────────
  function prevPeriod() {
    if (view === "day")   setFocusDate(d => addDays(d, -1));
    else if (view === "week")  setFocusDate(d => addDays(d, -7));
    else if (view === "month") {
      const dt = new Date(focusYear, focusMonth - 1, 1);
      setFocusDate(isoDate(dt.getFullYear(), dt.getMonth(), 1));
    }
  }
  function nextPeriod() {
    if (view === "day")   setFocusDate(d => addDays(d, 1));
    else if (view === "week")  setFocusDate(d => addDays(d, 7));
    else if (view === "month") {
      const dt = new Date(focusYear, focusMonth + 1, 1);
      setFocusDate(isoDate(dt.getFullYear(), dt.getMonth(), 1));
    }
  }

  function navLabel() {
    if (view === "day") return fmtLong(focusDate);
    if (view === "week") {
      const mon = startOfWeek(focusDate);
      const sun = addDays(mon, 6);
      return `${fmtShort(mon)} – ${fmtShort(sun)} ${parseDate(sun).getFullYear()}`;
    }
    return `${MONTH_NAMES[focusMonth]} ${focusYear}`;
  }

  // ── MONTH VIEW ───────────────────────────────────────────────────────────────
  function MonthView() {
    const firstDow = new Date(focusYear, focusMonth, 1).getDay();
    const offset = firstDow === 0 ? 6 : firstDow - 1;
    const daysInMonth = new Date(focusYear, focusMonth + 1, 0).getDate();
    const cells: (string | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(isoDate(focusYear, focusMonth, d));
    while (cells.length % 7 !== 0) cells.push(null);

    const countsByDate: Record<string, { total: number; pending: number; confirmed: number }> = {};
    for (const b of activeBookings) {
      if (!countsByDate[b.date]) countsByDate[b.date] = { total: 0, pending: 0, confirmed: 0 };
      countsByDate[b.date].total++;
      if (b.status === "pending") countsByDate[b.date].pending++;
      if (b.status === "confirmed") countsByDate[b.date].confirmed++;
    }

    return (
      <div className="agenda-month">
        <div className="agenda-month-header">
          {["Lun","Mar","Mer","Jeu","Ven","Sam","Dim"].map(d => (
            <div key={d} className="agenda-month-dh">{d}</div>
          ))}
        </div>
        <div className="agenda-month-grid">
          {cells.map((date, i) => {
            if (!date) return <div key={i} className="agenda-month-empty" />;
            const counts = countsByDate[date];
            const isToday = date === todayIso;
            const isPast = date < todayIso;
            const isFocus = date === focusDate && view === "day";
            return (
              <button
                key={date}
                className={`agenda-month-cell${isToday ? " today" : ""}${isPast ? " past" : ""}${isFocus ? " focused" : ""}${counts ? " has-rdv" : ""}`}
                onClick={() => { setFocusDate(date); setView("day"); }}
              >
                <span className="agenda-month-num">{parseInt(date.slice(8))}</span>
                {counts && (
                  <div className="agenda-month-dots">
                    {counts.pending > 0 && <span className="agenda-dot pending">{counts.pending}</span>}
                    {counts.confirmed > 0 && <span className="agenda-dot confirmed">{counts.confirmed}</span>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ── WEEK VIEW ────────────────────────────────────────────────────────────────
  function WeekView() {
    const mon = startOfWeek(focusDate);
    const days = Array.from({ length: 7 }, (_, i) => addDays(mon, i));
    const weekBookings = activeBookings.filter(b => days.includes(b.date));
    const slots = [...new Set(weekBookings.map(b => b.slot))].sort();
    if (slots.length === 0) {
      return (
        <div className="agenda-empty">
          <span>Aucun rendez-vous cette semaine.</span>
        </div>
      );
    }

    return (
      <div className="agenda-week">
        <div className="agenda-week-head">
          <div className="agenda-week-time-col" />
          {days.map(d => {
            const dt = parseDate(d);
            const isToday = d === todayIso;
            return (
              <div key={d} className={`agenda-week-day-col${isToday ? " today" : ""}`}>
                <div className="agenda-week-day-label">{DAY_SHORT[dt.getDay()]}</div>
                <div className="agenda-week-day-num">{dt.getDate()}</div>
              </div>
            );
          })}
        </div>
        {slots.map(slot => (
          <div key={slot} className="agenda-week-row">
            <div className="agenda-week-time">{slot}</div>
            {days.map(d => {
              const cell = weekBookings.filter(b => b.date === d && b.slot === slot);
              return (
                <div key={d} className="agenda-week-cell">
                  {cell.map(b => (
                    <div key={b.id} className="agenda-mini-card"
                      style={{ borderLeftColor: STATUS_COLOR[b.status], background: STATUS_BG[b.status] }}>
                      <div className="agenda-mini-name">{b.nom}</div>
                      <div className="agenda-mini-svc">{b.prestationLabel}</div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  // ── DAY VIEW ─────────────────────────────────────────────────────────────────
  function DayView() {
    const dayBookings = activeBookings
      .filter(b => b.date === focusDate)
      .sort((a, b) => a.slot.localeCompare(b.slot));

    if (dayBookings.length === 0) {
      return (
        <div className="agenda-empty">
          <span>Aucun rendez-vous ce jour.</span>
          <small style={{ color: "var(--dashboard-muted)", marginTop: ".35rem", fontSize: ".74rem" }}>
            {focusDate < todayIso ? "Journée passée." : "Aucune réservation pour l'instant."}
          </small>
        </div>
      );
    }

    return (
      <div className="agenda-day">
        {dayBookings.map(b => (
          <div key={b.id} className="agenda-day-row">
            <div className="agenda-day-time">{b.slot}</div>
            <div className="agenda-day-card"
              style={{ borderLeftColor: STATUS_COLOR[b.status], background: STATUS_BG[b.status] }}>
              <div className="agenda-day-card-head">
                <div>
                  <div className="agenda-day-name">{b.nom}</div>
                  <div className="agenda-day-svc">{b.prestationLabel}{b.degradeLabel ? ` · ${b.degradeLabel}` : ""}</div>
                </div>
                <span className="agenda-day-status" style={{ color: STATUS_COLOR[b.status] }}>
                  {STATUS_LABEL[b.status]}
                </span>
              </div>
              <div className="agenda-day-meta">
                <a href={`tel:${b.telephone}`}>{b.telephone}</a>
                {b.totalPrice > 0 && <span>{b.totalPrice} €</span>}
                {b.totalDuration > 0 && <span>~{b.totalDuration} min</span>}
              </div>
              <div className="agenda-day-actions">
                {b.status !== "confirmed" && (
                  <button className="btn btn-success btn-sm"
                    onClick={() => onStatusChange(b.id, "confirmed")}>✓ Confirmer</button>
                )}
                {b.status !== "cancelled" && (
                  <button className="btn btn-danger btn-sm"
                    onClick={() => onStatusChange(b.id, "cancelled")}>✕ Annuler</button>
                )}
                {b.status === "cancelled" && (
                  <button className="btn btn-ghost btn-sm"
                    onClick={() => onStatusChange(b.id, "pending")}>↩ Remettre</button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="agenda-root">
      {/* View toggle */}
      <div className="agenda-toolbar">
        <div className="agenda-view-tabs">
          {(["month","week","day","list"] as AgendaView[]).map(v => (
            <button key={v} className={`agenda-view-tab${view === v ? " active" : ""}`}
              onClick={() => setView(v)}>
              {v === "month" ? "Mois" : v === "week" ? "Semaine" : v === "day" ? "Jour" : "Liste"}
            </button>
          ))}
        </div>

        {view !== "list" && (
          <div className="agenda-nav">
            <button className="agenda-nav-btn" onClick={prevPeriod} aria-label="Précédent">‹</button>
            <span className="agenda-nav-label">
              {navLabel()}
              {view !== "month" && focusDate !== todayIso && (
                <button className="agenda-today-btn" onClick={() => setFocusDate(todayIso)}>
                  Aujourd&apos;hui
                </button>
              )}
            </span>
            <button className="agenda-nav-btn" onClick={nextPeriod} aria-label="Suivant">›</button>
          </div>
        )}
      </div>

      {/* Views */}
      {view === "list"  && <>{children}</>}
      {view === "month" && <MonthView />}
      {view === "week"  && <WeekView />}
      {view === "day"   && <DayView />}
    </div>
  );
}
