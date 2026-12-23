"use client";

import { useState, useEffect } from "react";

interface ContentEntry {
  key: string;
  value: string;
  page: string;
  label: string;
  updated_at: string;
}

const PAGE_LABELS: Record<string, string> = {
  home: "Page d'accueil",
  rdv: "Prise de rendez-vous",
  global: "Informations globales",
};

export default function AdminContentTab() {
  const [entries, setEntries] = useState<ContentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch("/api/admin/content")
      .then(async r => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          setError((data as { error?: string }).error === 'migration_needed' ? 'migration_needed' : (r.statusText || 'Erreur serveur'));
          return;
        }
        setEntries((data as { content: ContentEntry[] }).content);
      })
      .catch(e => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  function startEdit(key: string, current: string) {
    setEditing(prev => ({ ...prev, [key]: current }));
  }

  function cancelEdit(key: string) {
    setEditing(prev => { const n = { ...prev }; delete n[key]; return n; });
  }

  async function saveEdit(key: string) {
    const value = editing[key];
    if (value === undefined) return;
    setSaving(key);
    try {
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value }),
      });
      if (!res.ok) throw new Error(await res.text());
      setEntries(prev => prev.map(e => e.key === key ? { ...e, value } : e));
      setEditing(prev => { const n = { ...prev }; delete n[key]; return n; });
      setSaved(key);
      setTimeout(() => setSaved(null), 1800);
    } catch {
      alert("Erreur lors de la sauvegarde.");
    } finally {
      setSaving(null);
    }
  }

  if (loading) return <div className="content-tab-status">Chargement du contenu…</div>;
  if (error === 'migration_needed') return (
    <div className="content-tab-migration">
      <div className="content-tab-migration-icon">⚠</div>
      <strong>Table non créée</strong>
      <p>La table <code>site_content</code> n&apos;existe pas encore sur votre base Supabase.</p>
      <p>Appliquez la migration <code>007_photos_and_content.sql</code> dans votre SQL Editor Supabase pour activer cette fonctionnalité.</p>
    </div>
  );
  if (error) return <div className="content-tab-status content-tab-error">{error}</div>;

  const pages = [...new Set(entries.map(e => e.page))];

  return (
    <div className="content-tab">
      {pages.length === 0 && (
        <div className="content-tab-status">
          Aucune entrée de contenu. Appliquez la migration 007 pour initialiser la table.
        </div>
      )}
      {pages.map(page => (
        <div key={page} className="content-group">
          <h2 className="content-group-title">{PAGE_LABELS[page] ?? page}</h2>
          <div className="content-entries">
            {entries.filter(e => e.page === page).map(e => {
              const isEditing = editing[e.key] !== undefined;
              const isSaving = saving === e.key;
              const isSaved = saved === e.key;
              return (
                <div key={e.key} className={`content-entry${isEditing ? " is-editing" : ""}`}>
                  <div className="content-entry-meta">
                    <span className="content-entry-label">{e.label || e.key}</span>
                    <code className="content-entry-key">{e.key}</code>
                  </div>
                  {isEditing ? (
                    <div className="content-entry-edit">
                      <textarea
                        className="content-entry-textarea"
                        value={editing[e.key]}
                        onChange={ev => setEditing(prev => ({ ...prev, [e.key]: ev.target.value }))}
                        rows={Math.max(2, (editing[e.key] ?? "").split("\n").length)}
                        autoFocus
                      />
                      <div className="content-entry-btns">
                        <button
                          className="dashboard-button dashboard-button-primary"
                          onClick={() => saveEdit(e.key)}
                          disabled={isSaving}
                        >
                          {isSaving ? "Sauvegarde…" : "Sauvegarder"}
                        </button>
                        <button
                          className="dashboard-button dashboard-button-ghost"
                          onClick={() => cancelEdit(e.key)}
                          disabled={isSaving}
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="content-entry-display">
                      <p className="content-entry-value">{e.value || <em style={{ opacity: .45 }}>— vide —</em>}</p>
                      <button
                        className="content-entry-edit-btn"
                        onClick={() => startEdit(e.key, e.value)}
                      >
                        {isSaved ? "✓ Sauvegardé" : "Modifier"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
