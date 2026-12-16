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
    [error, setError] = useState("");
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
  }
  return (
    <section className="full play-history">
      <h3>
        <Clock3 size={19} /> Oynama geçmişim
      </h3>
      <p className="muted small">
        {sessions.length} oturum · {Math.floor(total / 60)} sa {total % 60} dk.
        Oyun sürene ayrıca eklenmez.
      </p>
      <details className="session-editor">
        <summary>Oturum kaydet</summary>
        <div className="session-fields">
          <label>
            Oturum tarihi
            <input
              type="date"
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
              onChange={(e) => setPlatform(e.target.value)}
            />
          </label>
          <label>
            Oturum notu
            <input
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
        <button className="button glass" type="button" onClick={add}>
          <Plus size={16} /> Oturum ekle
        </button>
        {error && <p role="alert">{error}</p>}
      </details>
      {sessions
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((s) => (
          <div className="play-row" key={s.id}>
            <div>
              <strong>
                <time dateTime={s.date}>
                  {s.date.split("-").reverse().join(".")}
                </time>{" "}
                · {s.minutes} dk
              </strong>
              <p className="muted small">
                {s.platform}
                {s.note && " · " + s.note}
              </p>
            </div>
            <button
              className="icon-button glass"
              type="button"
              aria-label={s.date + " oturumunu kaldır"}
              onClick={() => onChange(sessions.filter((x) => x.id !== s.id))}
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
    </section>
  );
}
