"use client";
import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
const supported = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;
async function send(
  uid: string | null,
  method: string,
  sub?: PushSubscription,
  check = false,
) {
  const res = await fetch("/api/push" + (check ? "?check=1" : ""), {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-ludex-account": uid ?? "",
    },
    body: sub ? JSON.stringify(sub) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error();
  return res.json();
}
export async function disablePush(uid: string | null) {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const old = sub.toJSON();
  if (!(await sub.unsubscribe())) throw Error();
  await send(uid, "DELETE", old as PushSubscription).catch(() => {});
}
export default function DevicePush({ identity }: { identity: string | null }) {
  const [enabled, set] = useState(false),
    [busy, wait] = useState(true),
    [feedback, say] = useState(""),
    [key, configure] = useState("");
  useEffect(() => {
    if (!supported()) {
      say(
        "Bu tarayıcıda cihaz bildirimleri kullanılamıyor. iPhone’da Ludex’i Ana Ekran’a ekleyip oradan aç.",
      );
      return;
    }
    let live = true;
    (async () => {
      const { publicKey } = await send(identity, "GET");
      const reg = await navigator.serviceWorker.register("/push-sw.js");
      const sub = await reg.pushManager.getSubscription();
      const active = sub && (await send(identity, "POST", sub, true)).enabled;
      if (live) {
        configure(publicKey);
        set(!!active);
      }
    })()
      .catch(() => live && say("Bildirim ayarları alınamadı."))
      .finally(() => live && wait(false));
    return () => {
      live = false;
    };
  }, [identity]);
  async function toggle() {
    wait(true);
    say("");
    try {
      if (enabled) {
        await disablePush(identity);
        set(false);
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") {
        say("Bildirimler için tarayıcı ayarlarından Ludex’e izin ver.");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const previous = await reg.pushManager.getSubscription();
      if (previous) await previous.unsubscribe();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      try {
        await send(identity, "POST", sub);
      } catch {
        await sub.unsubscribe();
        throw Error();
      }
      set(true);
    } catch {
      say("Cihaz tercihi kaydedilemedi. Tekrar dene.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="device-push">
      {key && (
        <button
          className="button"
          disabled={busy}
          aria-pressed={enabled}
          onClick={toggle}
        >
          {enabled ? <BellOff size={17} /> : <Bell size={17} />}Cihaz
          bildirimlerini {enabled ? "kapat" : "aç"}
        </button>
      )}
      <small role="status">
        {feedback ||
          (key
            ? enabled
              ? "Bu cihazda bildirimler açık."
              : "Takip, beğeni ve yorumlar için bu cihaza bildirim al."
            : "")}
      </small>
    </div>
  );
}
