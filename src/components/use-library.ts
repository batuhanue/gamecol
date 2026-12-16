"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { selectionSchema, type Selection } from "@/lib/community";
import { demoLibrary } from "@/lib/catalog";
import {
  emptyLibrary,
  Library,
  librarySchema,
  mergeLibraries,
} from "@/lib/model";
import {
  assessDraft,
  draftKey,
  draftSchema,
  legacyDraftKey,
  makeDraft,
} from "@/lib/drafts";
import { entryDelta } from "@/lib/library-delta";

const savedDraftKey = "gamecol.cloud-conflict.v2";
type Mode = "demo" | "local" | "cloud";
type SyncState =
  | "saved"
  | "pending"
  | "saving"
  | "offline"
  | "failed"
  | "conflict";
function download(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function useLibrary(liveOnly = false) {
  const uid = useRef("owner");
  const scoped = (key: string) =>
    uid.current === "owner" ? key : key + "." + uid.current;
  const localKey = liveOnly ? "ludex.owner.library.v1" : "gamecol.library.v1";
  const [account, setAccount] = useState("");
  const [identity, setIdentity] = useState<string | null>(null),
    [origin, setOrigin] = useState(""),
    [google, setGoogle] = useState(false);

  const [library, setLibrary] = useState<Library>(() =>
      liveOnly ? emptyLibrary() : demoLibrary(),
    ),
    [ready, setReady] = useState(false),
    [mode, setMode] = useState<Mode>(liveOnly ? "local" : "demo"),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [dirty, setDirty] = useState(false),
    [configured, setConfigured] = useState(false),
    [igdb, setIgdb] = useState(false),
    [syncState, setSyncState] = useState<SyncState>("saved"),
    [lastSaved, setLastSaved] = useState<string | null>(null),
    [hasRecovery, setHasRecovery] = useState(false);
  const choices = useRef<Selection[]>([]),
    hold = useRef(false);
  const remoteBase = useRef<Library | null>(null);
  const current = useRef(library),
    modeRef = useRef<Mode>(liveOnly ? "local" : "demo"),
    version = useRef(0),
    flight = useRef(false),
    pending = useRef(false),
    blocked = useRef(false),
    failed = useRef(false),
    epoch = useRef(0);
  const replace = useCallback((next: Library) => {
    current.current = next;
    setLibrary(next);
  }, []);
  const selectMode = useCallback((next: Mode) => {
    modeRef.current = next;
    setMode(next);
  }, []);
  const persistDraft = useCallback((next: Library, base: number) => {
    try {
      localStorage.setItem(
        scoped(draftKey),
        JSON.stringify({
          ...makeDraft(next, base, uid.current),
          postImages: choices.current,
        }),
      );
      return true;
    } catch {
      setError(
        "Yerel taslak saklanamadı. Yedeğini indir; kayıt başarıyla tamamlanana kadar bu sayfayı kapatma.",
      );
      return false;
    }
  }, []);
  const hydrateCloud = useCallback(async () => {
    const op = ++epoch.current;
    const r = await fetch("/api/library", {
      headers: { "x-ludex-account": uid.current },
      cache: "no-store",
    });
    const b = await r.json();
    if (!r.ok) throw new Error(b.error || "Bulut koleksiyonu yüklenemedi.");
    const data = librarySchema.parse(b.data);
    if (!Number.isSafeInteger(b.version) || b.version < 0)
      throw new Error("Geçersiz bulut sürümü.");
    if (op !== epoch.current) return;
    version.current = b.version;
    remoteBase.current = data;
    selectMode("cloud");
    blocked.current = false;
    failed.current = false;
    pending.current = false;
    setDirty(false);
    setSyncState("saved");
    setLastSaved(b.updated_at ?? null);
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(scoped(draftKey));
      setHasRecovery(
        !!(
          raw ||
          localStorage.getItem(scoped(savedDraftKey)) ||
          localStorage.getItem(scoped(legacyDraftKey))
        ),
      );
    } catch {
      setError("Tarayıcı taslaklarına erişilemiyor.");
    }
    choices.current = [];
    const draft = assessDraft(raw, b.version, uid.current);
    if (draft.state === "resume" || draft.state === "conflict") {
      choices.current =
        selectionSchema.array().max(40).safeParse(JSON.parse(raw!).postImages)
          .data ?? [];
      replace(draft.draft.data);
      pending.current = true;
      setDirty(true);
      blocked.current = draft.state === "conflict";
      setSyncState(blocked.current ? "conflict" : "pending");
      setError(
        blocked.current
          ? "Başka cihazda değişiklik var. Yerel taslak korunuyor. Taslağı dışa aktar veya Hesap bölümünden buluta dön."
          : "Kaydedilmemiş taslak kurtarıldı.",
      );
    } else {
      replace(data);
      if (draft.state === "invalid") {
        blocked.current = true;
        setSyncState("conflict");
        setError(
          "Eski taslak okunamadı. Üzerine yazılmadı; önce kurtarma dosyasını indir.",
        );
      } else setError("");
    }
  }, [replace, selectMode]);
  useEffect(() => {
    let cancelled = false;
    try {
      const raw = liveOnly ? null : localStorage.getItem(localKey);
      if (raw) {
        replace(librarySchema.parse(JSON.parse(raw)));
        selectMode("local");
      }
    } catch {
      setError("Yerel kayıt okunamadı. Orijinal veriye dokunulmadı.");
    }
    if (!liveOnly) setReady(true);
    fetch("/api/auth", { cache: "no-store" })
      .then((r) => r.json())
      .then(async (a) => {
        if (cancelled) return;
        setGoogle(a.google);
        setAccount(a.account || "");
        uid.current = a.identity || "owner";
        setIdentity(a.identity);
        setOrigin(a.origin || "");
        setConfigured(a.configured);
        setIgdb(a.igdb);
        if (a.authenticated) {
          await hydrateCloud();
          if (!cancelled && location.search === "?login=complete")
            history.replaceState({}, "", "/");
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            "Bulut bağlantısı kontrol edilemedi. Yerel koleksiyon kullanılabilir.",
          );
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
      epoch.current++;
    };
  }, [hydrateCloud, replace, selectMode, liveOnly, localKey]);
  function update(next: Library) {
    const checked = librarySchema.safeParse(next);
    if (!checked.success) {
      setError("Koleksiyon değişikliği geçerli değil.");
      return false;
    }
    if (modeRef.current === "cloud" && blocked.current) {
      setError("Çatışma çözülmeden taslağı değiştiremezsin. Önce yedeğini al.");
      return false;
    }
    replace(checked.data);
    if (modeRef.current === "cloud") {
      pending.current = true;
      failed.current = false;
      setDirty(true);
      setSyncState(navigator.onLine ? "pending" : "offline");
      persistDraft(checked.data, version.current);
    } else {
      selectMode("local");
      try {
        localStorage.setItem(localKey, JSON.stringify(checked.data));
        setError("");
      } catch {
        setError("Tarayıcı kaydı dolu veya kapalı. Koleksiyonunu dışa aktar.");
        return false;
      }
    }
    return true;
  }
  const sync = useCallback(async () => {
    if (
      modeRef.current !== "cloud" ||
      hold.current ||
      flight.current ||
      !pending.current ||
      blocked.current
    )
      return;
    if (!navigator.onLine) {
      setSyncState("offline");
      return;
    }
    flight.current = true;
    setSaving(true);
    setSyncState("saving");
    setError("");
    const images = choices.current;
    const snapshot = current.current,
      base = version.current,
      op = epoch.current;
    try {
      const delta = entryDelta(remoteBase.current, snapshot);
      const r = await fetch("/api/library", {
        method: delta ? "PATCH" : "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-ludex-account": uid.current,
        },
        body: JSON.stringify({
          ...(delta ?? { data: snapshot }),
          version: base,
          ...(images.length ? { postImages: images } : {}),
        }),
        signal: AbortSignal.timeout(20000),
      });
      const b = await r.json();
      if (op !== epoch.current) return;
      if (!r.ok) {
        if (r.status === 409) {
          blocked.current = true;
          setSyncState("conflict");
        }
        throw new Error(b.error || "Bulut kaydı başarısız.");
      }
      if (b.version !== base + 1)
        throw new Error("Sunucu sürüm yanıtı geçersiz.");
      choices.current = choices.current.filter((c) => !images.includes(c));
      version.current = b.version;
      remoteBase.current = snapshot;
      failed.current = false;
      setLastSaved(new Date().toISOString());
      if (current.current === snapshot) {
        pending.current = false;
        setDirty(false);
        setSyncState("saved");
        try {
          const raw = localStorage.getItem(scoped(draftKey));
          const stored = raw ? draftSchema.safeParse(JSON.parse(raw)) : null;
          if (
            stored?.success &&
            stored.data.baseVersion === base &&
            JSON.stringify(stored.data.data) === JSON.stringify(snapshot)
          )
            localStorage.removeItem(scoped(draftKey));
        } catch {
          setError("Kayıt başarılı, yerel taslak temizlenemedi.");
        }
      } else {
        persistDraft(current.current, version.current);
        setSyncState("pending");
      }
    } catch (e) {
      if (op === epoch.current) {
        failed.current = true;
        setError((e as Error).message + " Yerel taslak korunuyor.");
        if (!blocked.current)
          setSyncState(navigator.onLine ? "failed" : "offline");
      }
    } finally {
      flight.current = false;
      setSaving(false);
    }
  }, [persistDraft]);
  useEffect(() => {
    if (
      mode !== "cloud" ||
      !dirty ||
      saving ||
      blocked.current ||
      failed.current ||
      syncState === "offline"
    )
      return;
    const timer = setTimeout(() => void sync(), 800);
    return () => clearTimeout(timer);
  }, [mode, dirty, library, saving, syncState, sync]);
  useEffect(() => {
    const online = () => {
      if (modeRef.current === "cloud" && pending.current && !blocked.current) {
        failed.current = false;
        setSyncState("pending");
        void sync();
      }
    };
    const offline = () => {
      if (modeRef.current === "cloud" && pending.current)
        setSyncState("offline");
    };
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, [sync]);
  useEffect(() => {
    if (!liveOnly || mode !== "cloud") return;
    let disposed = false,
      reading = false;
    async function refresh() {
      if (
        reading ||
        document.hidden ||
        !navigator.onLine ||
        pending.current ||
        flight.current ||
        blocked.current
      )
        return;
      const op = epoch.current;
      reading = true;
      try {
        const response = await fetch("/api/library", {
          headers: { "x-ludex-account": uid.current },
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
        });
        if (disposed || op !== epoch.current) return;
        if (response.status === 401) {
          location.reload();
          return;
        }
        if (!response.ok) throw new Error();
        const body = await response.json();
        if (
          disposed ||
          op !== epoch.current ||
          pending.current ||
          flight.current ||
          blocked.current
        )
          return;
        if (
          Number.isSafeInteger(body.version) &&
          body.version > version.current
        ) {
          const next = librarySchema.parse(body.data);
          version.current = body.version;
          remoteBase.current = next;
          replace(next);
          setLastSaved(body.updated_at ?? null);
        }
      } catch {
        if (!disposed)
          setError("Güncel arşive ulaşılamadı. Mevcut kayıt korundu.");
      } finally {
        reading = false;
      }
    }
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      disposed = true;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [mode, liveOnly, replace]);
  async function login(password: string) {
    if (flight.current) return;
    setSaving(true);
    setError("");
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-ludex-account": uid.current,
        },
        body: JSON.stringify({ password }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error);
      await hydrateCloud();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setSaving(false);
    }
  }
  async function loadCloud() {
    if (flight.current)
      throw new Error("Kayıt sürüyor; tamamlanınca tekrar dene.");
    if (modeRef.current !== "cloud") throw new Error("Önce giriş yap.");
    if (pending.current || blocked.current) {
      try {
        const raw = localStorage.getItem(scoped(draftKey));
        if (raw) {
          const prior = localStorage.getItem(scoped(savedDraftKey));
          if (prior && prior !== raw)
            localStorage.setItem(
              `${scoped(savedDraftKey)}.${crypto.randomUUID()}`,
              prior,
            );
          localStorage.setItem(scoped(savedDraftKey), raw);
          localStorage.removeItem(scoped(draftKey));
          setHasRecovery(true);
        }
      } catch {
        throw new Error("Taslağı koruyamadım. Bulut yüklenmedi.");
      }
    }
    await hydrateCloud();
  }
  async function logout() {
    if (flight.current)
      throw new Error("Kayıt sürüyor; tamamlanınca tekrar dene.");
    if (liveOnly && pending.current) {
      await sync();
      if (pending.current)
        throw new Error(
          "Kaydedilmemiş değişiklikler var. Çıkmadan önce eşitle.",
        );
    }
    if (
      modeRef.current === "cloud" &&
      pending.current &&
      !blocked.current &&
      !persistDraft(current.current, version.current)
    )
      throw new Error("Taslak güvenle saklanmadı. Önce dışa aktar.");
    await import("./device-push")
      .then((m) => m.disablePush(uid.current))
      .catch(() => {});
    const r = await fetch("/api/auth", { method: "DELETE" });
    if (!r.ok) throw new Error("Çıkış yapılamadı.");
    if (liveOnly) {
      location.replace("/");
      return;
    }
    epoch.current++;
    try {
      const raw = liveOnly ? null : localStorage.getItem(localKey);
      replace(raw ? librarySchema.parse(JSON.parse(raw)) : emptyLibrary());
    } catch {
      replace(emptyLibrary());
    }
    selectMode("local");
    pending.current = false;
    blocked.current = false;
    failed.current = false;
    setDirty(false);
    setHasRecovery(false);
    setError("");
    setSyncState("saved");
  }
  function exportData() {
    download(
      { ...current.current, exportedAt: new Date().toISOString() },
      `gamecol-${new Date().toISOString().slice(0, 10)}.json`,
    );
  }
  async function importData(file: File, merge = false) {
    if (file.size > 3000000) throw new Error("Dosya en fazla 3 MB olabilir.");
    const parsed = librarySchema.parse(JSON.parse(await file.text()));
    if (blocked.current) throw new Error("Önce bulut durumunu yükle.");
    if (!merge) exportData();
    update(merge ? mergeLibraries(current.current, parsed) : parsed);
  }
  function restoreDraft() {
    if (modeRef.current !== "cloud") return;
    try {
      const raw =
        localStorage.getItem(scoped(draftKey)) ||
        localStorage.getItem(scoped(savedDraftKey)) ||
        localStorage.getItem(scoped(legacyDraftKey));
      if (!raw) throw new Error("Bu cihazda taslak bulunamadı.");
      const parsed = JSON.parse(raw),
        result = draftSchema.safeParse(parsed);
      download(
        result.success ? result.data.data : parsed,
        `gamecol-recovery-${new Date().toISOString().slice(0, 10)}.json`,
      );
      setError(
        "Kurtarma dosyası indirildi. Bulut kaydına otomatik uygulanmadı.",
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return {
    library,
    ready,
    identity,
    account,
    origin,
    google,
    liveOnly,
    mode,
    error,
    setError,
    update,
    waitForImage() {
      hold.current = true;
    },
    selectImages(incoming: Selection[]) {
      choices.current = [
        ...incoming,
        ...choices.current.filter(
          (c) => !incoming.some((i) => i.id === c.id && i.kind === c.kind),
        ),
      ].slice(0, 40);
      hold.current = false;
      persistDraft(current.current, version.current);
      void sync();
    },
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
    syncState,
    lastSaved,
    hasRecovery,
  };
}
