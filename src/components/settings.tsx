"use client";
import { useRef, useState, type CSSProperties } from "react";
import {
  Check,
  Cloud,
  Download,
  LogOut,
  Moon,
  Palette,
  Sparkles,
  Upload,
} from "lucide-react";
import Dialog from "./dialog";
import { useTabs } from "./use-tabs";
import SystemHealth from "./system-health";
import CatalogRefresh from "./catalog-refresh";
import { useLibrary } from "./use-library";
import { emptyLibrary, librarySchema, Library } from "@/lib/model";
import { SoundPreference, volumeRange } from "@/lib/ui-sound";
export type Appearance = {
  background: "dynamic" | "aurora" | "night";
  motion: boolean;
  opaque: boolean;
};
export default function Settings({
  appearance,
  onAppearance,
  sound,
  onSound,
  onClose,
  store,
}: {
  appearance: Appearance;
  onAppearance: (a: Appearance) => void;
  sound: SoundPreference;
  onSound: (s: SoundPreference) => void;
  onClose: () => void;
  store: ReturnType<typeof useLibrary>;
}) {
  const [tab, setTab] = useState("appearance"),
    [password, setPassword] = useState(""),
    [message, setMessage] = useState(""),
    [confirm, setConfirm] = useState(""),
    [backup, setBackup] = useState<{ file: File; data: Library } | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const tabs = useTabs(tab, (id) => {
    setTab(id);
    setMessage("");
    setConfirm("");
  });
  async function action(fn: () => Promise<void>) {
    try {
      await fn();
      setMessage("Tamamlandı.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <Dialog title="Kişiselleştir" onClose={onClose}>
      <div className="settings-content">
        <span className="eyebrow">TAMAMEN SANA AİT</span>
        <h2>Kendi dünyanı kur.</h2>
        <p className="muted">Koleksiyonunun atmosferini sen belirle.</p>
        <div className="tab-line" {...tabs.list} aria-label="Ayarlar">
          {[
            ["appearance", "Görünüm"],
            ["data", "Koleksiyon"],
            ["account", "Hesap"],
          ].map(([id, label]) => (
            <button key={id} {...tabs.tab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="settings-panel" {...tabs.panel}>
          {tab === "appearance" && (
            <>
              <h3>Arka plan</h3>
              <div className="theme-options">
                {(
                  [
                    ["dynamic", "Dinamik", "Seçtiğin oyunun dünyası", Sparkles],
                    ["aurora", "Aurora", "Renklerin yumuşak akışı", Palette],
                    ["night", "Gece", "Sakin ve odaklı", Moon],
                  ] as const
                ).map(([id, title, description, Icon]) => (
                  <button
                    key={id}
                    className={`theme-option ${id} ${appearance.background === id ? "selected" : ""}`}
                    onClick={() =>
                      onAppearance({ ...appearance, background: id })
                    }
                    aria-pressed={appearance.background === id}
                  >
                    <span className="theme-sample">
                      <Icon size={22} />
                      {appearance.background === id && <Check size={17} />}
                    </span>
                    <strong>{title}</strong>
                    <small>{description}</small>
                  </button>
                ))}
              </div>
              <div className="setting-row">
                <div>
                  <strong>Akışkan hareketler</strong>
                  <p>Yumuşak geçişler ve ışık yansımaları.</p>
                </div>
                <button
                  className={`switch ${appearance.motion ? "on" : ""}`}
                  role="switch"
                  aria-checked={appearance.motion}
                  aria-label="Akışkan hareketler"
                  onClick={() =>
                    onAppearance({ ...appearance, motion: !appearance.motion })
                  }
                >
                  <span />
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Saydamlığı azalt</strong>
                  <p>Cam hissini koruyan daha belirgin yüzeyler.</p>
                </div>
                <button
                  className={`switch ${appearance.opaque ? "on" : ""}`}
                  role="switch"
                  aria-checked={appearance.opaque}
                  aria-label="Saydamlığı azalt"
                  onClick={() =>
                    onAppearance({ ...appearance, opaque: !appearance.opaque })
                  }
                >
                  <span />
                </button>
              </div>
              <p className="muted small">
                Cihazının hareket azaltma tercihi de uygulanır.
              </p>
              <h3>Ses</h3>
              <div className="setting-row">
                <div>
                  <strong>Arayüz sesleri</strong>
                  <p>Gezinirken ve seçim yaparken kısa, yumuşak dokunuşlar.</p>
                </div>
                <button
                  className={`switch ${sound.enabled ? "on" : ""}`}
                  role="switch"
                  aria-checked={sound.enabled}
                  aria-label="Arayüz sesleri"
                  onClick={() => onSound({ ...sound, enabled: !sound.enabled })}
                >
                  <span />
                </button>
              </div>
              {sound.enabled && (
                <div className="setting-row">
                  <label htmlFor="sound-level">
                    <strong>Ses düzeyi</strong>
                    <span aria-hidden="true">
                      %{Math.round(sound.volume * 100)}
                    </span>
                  </label>
                  <input
                    id="sound-level"
                    className="slider"
                    type="range"
                    style={
                      {
                        "--p":
                          (sound.volume - volumeRange.min) /
                          (volumeRange.max - volumeRange.min),
                      } as CSSProperties
                    }
                    min={volumeRange.min}
                    max={volumeRange.max}
                    step={volumeRange.step}
                    value={sound.volume}
                    aria-valuetext={`%${Math.round(sound.volume * 100)}`}
                    onChange={(e) =>
                      onSound({ ...sound, volume: Number(e.target.value) })
                    }
                  />
                </div>
              )}
            </>
          )}
          {tab === "data" && (
            <>
              <CatalogRefresh store={store} />
              <div className="info-card glass">
                <h3>Koleksiyonun seninle kalsın.</h3>
                <p className="muted">
                  Oyunlarını, incelemelerini, sıralamanı ve ödüllerini JSON
                  olarak yedekle. Dosyayı doğruladıktan sonra birleştir veya
                  tamamen değiştir.
                </p>
                <div className="button-row">
                  <button className="button primary" onClick={store.exportData}>
                    <Download size={17} /> Dışa aktar
                  </button>
                  <button
                    className="button glass"
                    onClick={() => upload.current?.click()}
                  >
                    <Upload size={17} /> İçe aktar
                  </button>
                </div>
                <input
                  ref={upload}
                  hidden
                  type="file"
                  accept="application/json,.json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      if (file.size > 3000000) throw Error("Yedek çok büyük.");
                      setBackup({
                        file,
                        data: librarySchema.parse(
                          JSON.parse(await file.text()),
                        ),
                      });
                      setMessage("");
                    } catch {
                      setMessage(
                        "Yedek geçersiz; mevcut kayıtlar değiştirilmedi.",
                      );
                    }
                  }}
                />
              </div>
              {backup && (
                <div className="info-card glass">
                  <h3>İçe aktarma önizlemesi</h3>
                  <p>
                    {backup.data.entries.length} aktif oyun ·{" "}
                    {backup.data.archivedEntries.length} arşiv ·{" "}
                    {backup.data.ceremonies.length} tören ·{" "}
                    {backup.data.awards.length} eski ödül ·{" "}
                    {backup.data.bestHistory.length} Best for Me kaydı
                  </p>
                  <div className="button-row">
                    <button
                      className="button primary"
                      onClick={() =>
                        action(async () => {
                          await store.importData(backup.file, true);
                          setBackup(null);
                        })
                      }
                    >
                      Birleştir
                    </button>
                    <button
                      className="button glass"
                      onClick={() => {
                        if (confirm !== "replace") {
                          setConfirm("replace");
                          return;
                        }
                        action(async () => {
                          await store.importData(backup.file, false);
                          setBackup(null);
                          setConfirm("");
                        });
                      }}
                    >
                      {confirm === "replace"
                        ? "Yedek al ve değiştir"
                        : "Tamamen değiştir"}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => {
                        setBackup(null);
                        setConfirm("");
                      }}
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              )}
              <div className="setting-row">
                <div>
                  <strong>Boş koleksiyonla başla</strong>
                  <p>Örnek oyunları temizle, kendi rafını oluştur.</p>
                </div>
                <button
                  className="text-button"
                  onClick={() => setConfirm("empty")}
                >
                  Başla
                </button>
              </div>
              {store.mode === "cloud" && (
                <div className="setting-row">
                  <div>
                    <strong>Kaydedilmemiş taslağı kurtar</strong>
                    <p>Kaydedilmemiş veya çakışan taslağı JSON olarak indir.</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => {
                      store.restoreDraft();
                      setMessage(
                        "Kurtarma dosyası bulut verisinin üzerine yazılmaz.",
                      );
                    }}
                  >
                    Taslağı indir
                  </button>
                </div>
              )}
              {confirm === "empty" && (
                <div className="confirmation">
                  <p>
                    {confirm === "empty"
                      ? "Mevcut koleksiyon bu cihazda temizlenecek. Önce dışa aktararak yedek alabilirsin."
                      : "Seçeceğin yedek, mevcut koleksiyonunun yerine geçecek."}
                  </p>
                  <div className="button-row">
                    <button
                      className="button primary"
                      onClick={() => {
                        if (confirm === "empty") {
                          store.exportData();
                          store.update(emptyLibrary());
                          setConfirm("");
                          setMessage("Koleksiyonun yeni oyunlara hazır.");
                        } else upload.current?.click();
                      }}
                    >
                      Devam et
                    </button>
                    <button
                      className="button glass"
                      onClick={() => setConfirm("")}
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {tab === "account" && (
            <>
              <div className="cloud-heading">
                <Cloud size={32} />
                <div>
                  <h3>
                    {store.liveOnly
                      ? "Google hesabı"
                      : "Her ekranda aynı koleksiyon."}
                  </h3>
                  <p className="muted">
                    {store.mode === "cloud"
                      ? store.account || "Kişisel hesabına bağlısın."
                      : store.liveOnly
                        ? "Koleksiyon bu cihazda saklanıyor. Tarayıcı verilerini temizlemeden önce yedeğini indir."
                        : "Kişisel hesabınla cihazların arasında devam et."}
                  </p>
                </div>
              </div>
              {store.mode === "cloud" ? (
                <>
                  {store.identity === "owner" && <SystemHealth />}
                  <div className="button-row">
                    <button
                      className="button primary"
                      disabled={store.saving}
                      onClick={() => action(store.sync)}
                    >
                      <Cloud size={17} />
                      {store.saving ? "Kaydediliyor…" : "Buluta kaydet"}
                    </button>
                    <button
                      className="button glass"
                      onClick={() => setConfirm("reload")}
                    >
                      Buluttan yükle
                    </button>
                  </div>
                  <button
                    className="button glass"
                    onClick={() => setConfirm("logout")}
                  >
                    <LogOut size={16} /> Çıkış yap
                  </button>
                  {confirm && (
                    <div className="confirmation">
                      <p>
                        Kaydedilmemiş değişikliklerin varsa önce buluta kaydet
                        veya dışa aktar. Devam edilsin mi?
                      </p>
                      <div className="button-row">
                        <button
                          className="button primary"
                          onClick={() => {
                            action(
                              confirm === "reload"
                                ? store.loadCloud
                                : store.logout,
                            );
                            setConfirm("");
                          }}
                        >
                          Devam et
                        </button>
                        <button
                          className="button glass"
                          onClick={() => setConfirm("")}
                        >
                          Vazgeç
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : store.liveOnly ? (
                <button
                  className="button glass"
                  onClick={() => action(store.logout)}
                >
                  Çıkış yap
                </button>
              ) : store.configured ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    action(() => store.login(password));
                    setPassword("");
                  }}
                >
                  <label>
                    Kişisel hesap parolan
                    <input
                      type="password"
                      value={password}
                      autoComplete="current-password"
                      required
                      maxLength={256}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button
                    className="button primary"
                    disabled={store.saving}
                    type="submit"
                  >
                    {store.saving ? "Bağlanıyor…" : "Giriş yap"}
                  </button>
                  <p className="muted small">
                    Yerel koleksiyonun ayrı tutulur. Girişte buluttaki
                    koleksiyon açılır; yedeğini daha sonra içe aktarabilirsin.
                  </p>
                </form>
              ) : (
                <div className="info-card glass">
                  <strong>Şu an bu cihazda kullanıyorsun.</strong>
                  <p className="muted">
                    Oyunların bu tarayıcıda saklanır. Hesap bağlantısı
                    tamamlandığında bulut kaydı ve tüm oyun kataloğu açılacak.
                    Tarayıcı verilerini temizlemeden önce yedek al.
                  </p>
                  <a
                    href="https://github.com/batuhanue/gamecol/blob/main/docs/SETUP.md"
                    target="_blank"
                    rel="noreferrer"
                    className="text-button"
                  >
                    Kurulum rehberi ↗
                  </a>
                </div>
              )}
            </>
          )}
        </div>
        {(message || store.error) && (
          <p role="status" className="inline-message">
            {store.error || message}
          </p>
        )}
      </div>
    </Dialog>
  );
}
