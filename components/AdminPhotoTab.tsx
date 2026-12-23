"use client";

import { useState, useEffect, useRef } from "react";
import { PHOTO_SLOTS } from "@/lib/photo-slots";

interface Photo {
  key: string;
  url: string;
  size: number;
  mimeType: string;
  updatedAt: string;
}

interface SlotState {
  key: string;
  currentUrl: string;
  uploading: boolean;
  uploadError: string | null;
}

const PAGE_GROUP_LABELS: Record<string, string> = {
  rdv: "Formulaire de réservation",
  home: "Galerie — Page d'accueil",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function AdminPhotoTab() {
  // ── Slots ────────────────────────────────────────────────────────────────
  const [slotStates, setSlotStates] = useState<Record<string, SlotState>>(() =>
    Object.fromEntries(PHOTO_SLOTS.map(s => [s.key, { key: s.key, currentUrl: s.fallbackUrl, uploading: false, uploadError: null }]))
  );
  const slotInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    fetch("/api/site/photos")
      .then(r => r.ok ? r.json() : null)
      .then((d: { photos: Record<string, string> } | null) => {
        if (!d?.photos) return;
        setSlotStates(prev => {
          const next = { ...prev };
          for (const slot of PHOTO_SLOTS) {
            const shortKey = slot.key.replace("photo.", "");
            if (d.photos[shortKey]) {
              next[slot.key] = { ...next[slot.key], currentUrl: d.photos[shortKey] };
            }
          }
          return next;
        });
      })
      .catch(() => {});
  }, []);

  async function handleSlotUpload(slotKey: string, file: File) {
    setSlotStates(prev => ({ ...prev, [slotKey]: { ...prev[slotKey], uploading: true, uploadError: null } }));
    try {
      const form = new FormData();
      form.append("slotKey", slotKey);
      form.append("file", file);
      const res = await fetch("/api/admin/photos/slots", { method: "POST", body: form });
      const data = await res.json() as { ok?: boolean; url?: string; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Erreur upload");
      setSlotStates(prev => ({
        ...prev,
        [slotKey]: { ...prev[slotKey], currentUrl: data.url!, uploading: false, uploadError: null },
      }));
    } catch (e) {
      setSlotStates(prev => ({
        ...prev,
        [slotKey]: { ...prev[slotKey], uploading: false, uploadError: e instanceof Error ? e.message : "Erreur" },
      }));
    }
    const ref = slotInputRefs.current[slotKey];
    if (ref) ref.value = "";
  }

  // ── Free library ─────────────────────────────────────────────────────────
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [libLoading, setLibLoading] = useState(true);
  const [libError, setLibError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadLibrary() {
    setLibLoading(true);
    setLibError(null);
    try {
      const res = await fetch("/api/admin/photos");
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json() as { photos: Photo[] };
      // Filter out slot files from free library
      const slotKeys = new Set(PHOTO_SLOTS.map(s => s.storageKey));
      setPhotos(data.photos.filter(p => !slotKeys.has(p.key) && !p.key.startsWith("slots/")));
    } catch (e) {
      setLibError(e instanceof Error ? e.message : "Erreur");
    } finally {
      setLibLoading(false);
    }
  }

  useEffect(() => { loadLibrary(); }, []);

  async function handleLibUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("filename", file.name);
      const res = await fetch("/api/admin/photos", { method: "POST", body: form });
      if (!res.ok) { const err = await res.json() as { error: string }; throw new Error(err.error); }
      await loadLibrary();
    } catch (e) { setUploadError(e instanceof Error ? e.message : "Erreur upload"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  async function handleDelete(key: string) {
    if (!confirm(`Supprimer « ${key} » définitivement ?`)) return;
    setDeletingKey(key);
    try {
      const res = await fetch(`/api/admin/photos/${encodeURIComponent(key)}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) throw new Error();
      setPhotos(prev => prev.filter(p => p.key !== key));
    } catch { alert("Impossible de supprimer."); }
    finally { setDeletingKey(null); }
  }

  async function copyUrl(url: string, key: string) {
    await navigator.clipboard.writeText(url);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  // ── Group slots by page ──────────────────────────────────────────────────
  const slotPages = [...new Set(PHOTO_SLOTS.map(s => s.page))];

  return (
    <div className="photo-tab">

      {/* ── NAMED SLOTS ────────────────────────────────────────────────── */}
      {slotPages.map(page => (
        <section key={page} className="photo-slots-section">
          <h2 className="photo-slots-title">{PAGE_GROUP_LABELS[page] ?? page}</h2>
          <div className="photo-slots-grid">
            {PHOTO_SLOTS.filter(s => s.page === page).map(slot => {
              const state = slotStates[slot.key];
              return (
                <div key={slot.key} className="photo-slot-card">
                  <div className="photo-slot-preview">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={state.currentUrl}
                      alt={slot.label}
                      loading="lazy"
                      onError={e => { (e.target as HTMLImageElement).src = slot.fallbackUrl; }}
                    />
                    <div className="photo-slot-overlay">
                      <button
                        className="photo-slot-replace-btn"
                        onClick={() => slotInputRefs.current[slot.key]?.click()}
                        disabled={state.uploading}
                      >
                        {state.uploading ? "Envoi…" : "Remplacer"}
                      </button>
                    </div>
                  </div>
                  <div className="photo-slot-info">
                    <span className="photo-slot-label">{slot.label}</span>
                    <span className="photo-slot-desc">{slot.desc}</span>
                    {state.currentUrl !== slot.fallbackUrl && (
                      <span className="photo-slot-badge">Personnalisée</span>
                    )}
                    {state.uploadError && (
                      <span className="photo-slot-err">{state.uploadError}</span>
                    )}
                  </div>
                  <input
                    ref={el => { slotInputRefs.current[slot.key] = el; }}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    style={{ display: "none" }}
                    onChange={e => { const f = e.target.files?.[0]; if (f) handleSlotUpload(slot.key, f); }}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* ── FREE LIBRARY ───────────────────────────────────────────────── */}
      <section className="photo-library-section">
        <div className="photo-library-head">
          <h2 className="photo-slots-title">Bibliothèque d&apos;images</h2>
          <button
            className="dashboard-button dashboard-button-primary"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? "Envoi…" : "+ Ajouter une photo"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            style={{ display: "none" }}
            onChange={handleLibUpload}
          />
        </div>
        {uploadError && <div className="photo-tab-error">{uploadError}</div>}

        {libLoading ? (
          <div className="photo-tab-status">Chargement…</div>
        ) : libError ? (
          <div className="photo-tab-error photo-tab-status">{libError}</div>
        ) : photos.length === 0 ? (
          <div className="photo-tab-status">
            Aucune photo libre. Cliquez sur « + Ajouter une photo » pour en uploader.
          </div>
        ) : (
          <div className="photo-grid">
            {photos.map(p => (
              <div key={p.key} className="photo-card">
                <div className="photo-card-img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={p.key} loading="lazy" />
                </div>
                <div className="photo-card-body">
                  <div className="photo-card-name" title={p.key}>{p.key}</div>
                  <div className="photo-card-meta">{formatBytes(p.size)}</div>
                </div>
                <div className="photo-card-actions">
                  <button className="photo-card-btn" onClick={() => copyUrl(p.url, p.key)}>
                    {copiedKey === p.key ? "✓ Copié" : "Copier URL"}
                  </button>
                  <button
                    className="photo-card-btn photo-card-btn--danger"
                    onClick={() => handleDelete(p.key)}
                    disabled={deletingKey === p.key}
                  >
                    {deletingKey === p.key ? "…" : "Supprimer"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
