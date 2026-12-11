"use client";
import { useEffect, useRef, useState } from "react";
import { demoLibrary } from "@/lib/catalog";
import { emptyLibrary, Library, librarySchema } from "@/lib/model";
const localKey = "gamecol.library.v1";
export function useLibrary() {
  const [library, setLibrary] = useState<Library>(demoLibrary),
    [ready, setReady] = useState(false),
    [mode, setMode] = useState<"demo" | "local" | "cloud">("demo"),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [dirty, setDirty] = useState(false),
    [configured, setConfigured] = useState(false),
    [igdb, setIgdb] = useState(false);
  const version = useRef(0),
    current = useRef(library),
    modeRef = useRef(mode);
  current.current = library;
  modeRef.current = mode;
  useEffect(() => {
    try {
      const raw = localStorage.getItem(localKey);
      if (raw) {
        const parsed = librarySchema.safeParse(JSON.parse(raw));
        if (parsed.success) {
          setLibrary(parsed.data);
          setMode("local");
        } else
          setError(
            "Kayıtlı koleksiyon okunamadı. Orijinal veriye dokunulmadı.",
          );
      }
    } catch {
      setError(
        "Tarayıcı kaydına erişilemiyor. Dışa aktararak yedek alabilirsin.",
      );
    }
    setReady(true);
    fetch("/api/auth")
      .then((r) => r.json())
      .then(async (a) => {
        setConfigured(a.configured);
        setIgdb(a.igdb);
        if (a.authenticated) {
          const r = await fetch("/api/library");
          if (!r.ok) throw new Error("Bulut koleksiyonu yüklenemedi.");
          const b = await r.json();
          const p = librarySchema.parse(b.data);
          setLibrary(p);
          version.current = b.version;
          setMode("cloud");
        }
      })
      .catch(() =>
        setError(
          "Bulut bağlantısı kontrol edilemedi. Yerel koleksiyon kullanılabilir.",
        ),
      );
  }, []);
  function update(next: Library) {
    const checked = librarySchema.safeParse(next);
    if (!checked.success) {
      setError("Koleksiyon değişikliği geçerli değil.");
      return;
    }
    setLibrary(checked.data);
    setDirty(true);
    const nextMode = modeRef.current === "demo" ? "local" : modeRef.current;
    setMode(nextMode);
    try {
      localStorage.setItem(
        nextMode === "cloud" ? "gamecol.cloud-draft.v1" : localKey,
        JSON.stringify(checked.data),
      );
    } catch {
      setError("Tarayıcı kaydı dolu veya kapalı. Koleksiyonunu dışa aktar.");
    }
  }
  async function login(password: string) {
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      await loadCloud();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setSaving(false);
    }
  }
  async function loadCloud() {
    const r = await fetch("/api/library");
    const b = await r.json();
    if (!r.ok) throw new Error(b.error);
    setLibrary(librarySchema.parse(b.data));
    version.current = b.version;
    setMode("cloud");
    setDirty(false);
    setError("");
  }
  async function sync() {
    setSaving(true);
    setError("");
    const snapshot = current.current;
    try {
      const r = await fetch("/api/library", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: snapshot, version: version.current }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      version.current = b.version;
      if (current.current === snapshot) setDirty(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function logout() {
    const r = await fetch("/api/auth", { method: "DELETE" });
    if (!r.ok) {
      setError("Çıkış yapılamadı. Tekrar dene.");
      return;
    }
    try {
      const raw = localStorage.getItem(localKey);
      setLibrary(raw ? librarySchema.parse(JSON.parse(raw)) : emptyLibrary());
    } catch {
      setLibrary(emptyLibrary());
    }
    setMode("local");
    setDirty(false);
  }
  function exportData() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(current.current, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `gamecol-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importData(file: File) {
    if (file.size > 3000000) throw new Error("Dosya en fazla 3 MB olabilir.");
    const parsed = librarySchema.safeParse(JSON.parse(await file.text()));
    if (!parsed.success) throw new Error("Geçerli bir Gamecol yedeği seç.");
    update(parsed.data);
  }
  function restoreDraft() {
    try {
      const raw = localStorage.getItem("gamecol.cloud-draft.v1");
      if (!raw) throw new Error("Bu cihazda taslak bulunamadı.");
      update(librarySchema.parse(JSON.parse(raw)));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return {
    library,
    ready,
    mode,
    error,
    setError,
    update,
    configured,
    igdb,
    saving,
    dirty,
    login,
    logout,
    sync,
    loadCloud,
    exportData,
    importData,
    restoreDraft,
  };
}
