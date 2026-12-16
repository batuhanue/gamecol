"use client";
import { useState } from "react";
import { Clock3, Plus, Trash2 } from "lucide-react";
import { PlaySession, playSessionSchema } from "@/lib/model";
const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
};
export default function PlaySessions({
  sessions,
  platforms,
  onChange,
}: {
  sessions: PlaySession[];
  platforms: string[];
  onChange: (v: PlaySession[]) => void;
}) {
  const [date, setDate] = useState(today),
    [minutes, setMinutes] = useState(60),
    [platform, setPlatform] = useState(""),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [adding, setAdding] = useState(false);
  const total = sessions.reduce((n, s) => n + s.minutes, 0);
  function add() {
    const result = playSessionSchema.safeParse({
      id: crypto.randomUUID(),
      date,
      minutes,
      platform,
      note,
    });
    if (!result.success || sessions.length >= 5000) {
      setError("Geçerli tarih ve 1–1440 dakika gir.");
      return;
    }
    onChange([...sessions, result.data]);
    setNote("");
    setError("");
    setAdding(false);
  }
  return (
    <section className="play-history">
      <h4>
        <Clock3 size={17} /> Oynama geçmişim
      </h4>
      <p className="muted small">
        {sessions.length
          ? `${sessions.length} oturum · ${duration(total)}`
          : "Henüz oturum yok"}
        . Oturumlar, elle girdiğin oynama süresinden ayrı tutulur.
      </p>
      {adding ? (
        <div className="session-form">
          <label>
            Oturum tarihi
            <input
              type="date"
              autoFocus
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Süre (dakika)
            <input
              type="number"
              value={minutes}
              min={1}
              max={1440}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          </label>
          <label>
            Platform
            <input
              value={platform}
              maxLength={100}
              list="session-platforms"
              onChange={(e) => setPlatform(e.target.value)}
            />
            <datalist id="session-platforms">
              {platforms.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </label>
          <label>
            Oturum notu
            <input
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="session-actions">
            <button className="button" type="button" onClick={add}>
              <Plus size={16} /> Oturumu kaydet
            </button>
            <button
              className="text-button"
              type="button"
              onClick={() => {
                setAdding(false);
                setError("");
              }}
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : (
        <button
          className="button glass"
          type="button"
          onClick={() => setAdding(true)}
        >
          <Plus size={16} /> Oturum ekle
        </button>
      )}
      {error && <p role="alert">{error}</p>}
      {sessions.length > 0 && (
        <ol className="session-list">
          {sessions
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((s) => (
              <li className="play-row" key={s.id}>
                <time dateTime={s.date}>{dayLabel(s.date)}</time>
                <div>
                  <strong>{duration(s.minutes)}</strong>
                  {(s.platform || s.note) && (
                    <p className="muted small">
                      {[s.platform, s.note].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <button
                  className="icon-button glass"
                  type="button"
                  aria-label={s.date + " oturumunu kaldır"}
                  onClick={() =>
                    onChange(sessions.filter((x) => x.id !== s.id))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
        </ol>
      )}
    </section>
  );
}
const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return [h && `${h} sa`, (m || !h) && `${m} dk`].filter(Boolean).join(" ");
};
const dayLabel = (date: string) => {
  const d = new Date(date + "T12:00:00");
  return Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};
