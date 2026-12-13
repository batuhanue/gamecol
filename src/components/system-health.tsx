"use client";
import { useState } from "react";
const states: Record<string, string> = {
  connected: "Bağlı",
  authenticated: "Oturum açık",
  failed: "Bağlantı kurulamadı",
  unverified: "Henüz doğrulanmadı",
  not_configured: "Yapılandırılmadı",
  IGDB_AUTH_FAILED: "Katalog yetkilendirmesi başarısız",
  IGDB_NOT_CONFIGURED: "Katalog yapılandırılmadı",
  IGDB_UNAVAILABLE: "Kataloğa ulaşılamıyor",
  RATE_LIMITED: "İstek sınırına ulaşıldı",
  MIGRATION_REQUIRED: "Veritabanı güncellemesi gerekli",
};
export default function SystemHealth() {
  const [data, setData] = useState<Record<string, string | null> | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function check() {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/health", { cache: "no-store" }),
        b = await r.json();
      if (!r.ok) throw new Error(b.error);
      setData(b);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<string, string> = {
    version: "Sürüm",
    commit: "Commit",
    environment: "Ortam",
    authentication: "Oturum",
    neon: "Neon",
    migration: "Migration",
    igdb: "Oyun kataloğu",
    steamgriddb: "SteamGridDB",
    lastSaved: "Son bulut kaydı",
    lastCatalogQuery: "Son başarılı katalog sorgusu",
    lastArtworkQuery: "Son başarılı SteamGridDB sorgusu",
    checkedAt: "Kontrol zamanı",
  };
  return (
    <section className="info-card glass">
      <h3>Sistem sağlığı</h3>
      <p className="muted small">
        Sonuçlar gerçek sunucu sorgularına dayanır; yapılandırma bir bağlantı
        doğrulaması değildir.
      </p>
      <button className="button glass" disabled={busy} onClick={check}>
        {busy ? "Kontrol ediliyor…" : "Bağlantıları doğrula"}
      </button>
      {error && <p role="alert">{error}</p>}
      {data &&
        Object.entries(labels).map(([key, label]) => (
          <div key={key} className="setting-row">
            <span>{label}</span>
            <strong>
              {states[data[key] ?? ""] ?? data[key] ?? "Henüz yok"}
            </strong>
          </div>
        ))}
    </section>
  );
}
