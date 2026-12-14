"use client";
import { useState, useRef, useMemo } from "react";
import { ArrowLeft, Download, Move, SlidersHorizontal } from "lucide-react";
import { materials, Material } from "@/lib/optical";
import { OpticalSurface } from "./surface";
import { FluidNav } from "./fluid-nav";
const controls: [keyof Material, string, number, number, number][] = [
  ["strength", "Kırılma şiddeti", 0, 70, 1],
  ["bezel", "Kenar bandı", 2, 40, 1],
  ["blur", "Difüzyon", 0, 16, 0.5],
  ["thickness", "Optik hacim", 0.3, 1.6, 0.05],
  ["zoom", "Mercek etkisi", 0, 0.3, 0.01],
  ["dispersion", "RGB ayrışması", 0, 0.18, 0.005],
  ["radius", "Köşe yarıçapı", 4, 60, 1],
  ["tint", "Cam tonu", 0, 0.45, 0.01],
  ["specular", "Yüzey ışığı", 0, 1, 0.05],
  ["saturation", "Doygunluk", 0.7, 2, 0.05],
  ["elasticity", "Geometri elastikiyeti", 0.2, 1.5, 0.05],
  ["mergeRadius", "Birleşme bandı", 1, 65, 1],
];
const proofMaterial = {
  ...materials.Crystal,
  blur: 0,
  tint: 0,
  specular: 0,
  saturation: 1,
  dispersion: 0,
  zoom: 0,
  bezel: 22,
};
export default function OpticalLab() {
  const [profile, setProfile] = useState<keyof typeof materials>("Liquid"),
    [m, setM] = useState<Material>(materials.Liquid),
    [scene, setScene] = useState("grid"),
    [active, setActive] = useState("Keşfet"),
    [renderer, setRenderer] = useState("css-fallback"),
    [fallback, setFallback] = useState(false),
    [gap, setGap] = useState(100),
    [switchOn, setSwitchOn] = useState(true),
    [range, setRange] = useState(52),
    [proofStrength, setProofStrength] = useState(36),
    [position, setPosition] = useState({ x: 56, y: 48 }),
    [renderMs, setRenderMs] = useState<number | null>(null);
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(
      null,
    ),
    stage = useRef<HTMLDivElement>(null),
    lens = useRef<HTMLDivElement>(null);
  const unionShape = useMemo(() => ({ kind: "union" as const, gap }), [gap]);
  const sceneClass = `lab-scene scene-${scene}`;
  const sceneStyle =
    scene === "ori"
      ? { backgroundImage: "url(/art/ori-hero.webp)" }
      : scene === "rdr"
        ? { backgroundImage: "url(/art/rdr2-hero.webp)" }
        : {};
  const chooseProfile = (p: keyof typeof materials) => {
    setProfile(p);
    setM({ ...materials[p] });
  };
  function measure() {
    const start = performance.now();
    let frames = 0;
    let prev = start;
    const intervals: number[] = [];
    const run = (t: number) => {
      intervals.push(t - prev);
      prev = t;
      frames++;
      if (frames < 60) requestAnimationFrame(run);
      else
        setRenderMs(
          intervals.slice(1).reduce((s, v) => s + v, 0) / (frames - 1),
        );
    };
    requestAnimationFrame(run);
  }
  function save() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ profile, material: m }, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "ludex-material-preset.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <main className="optical-lab">
      <header className="lab-heading">
        <a href="/" className="button glass">
          <ArrowLeft size={18} />
          Ludex
        </a>
        <div>
          <span className="eyebrow">MATERIAL RESEARCH · DEV ONLY</span>
          <h1>Optical Lab</h1>
          <p className="muted">
            Aynı sahne, farklı materyaller. Camın arkasındaki çizgileri incele.
          </p>
        </div>
        <span className="tag">{renderer}</span>
      </header>
      <section className="lab-grid">
        <div>
          <div className="lab-toolbar">
            <label>
              Test sahnesi
              <select value={scene} onChange={(e) => setScene(e.target.value)}>
                <option value="grid">Kontrastlı ızgara</option>
                <option value="type">Metin ve çizgiler</option>
                <option value="ori">Ori · soğuk</option>
                <option value="rdr">RDR2 · sıcak</option>
                <option value="light">Açık sahne</option>
              </select>
            </label>
            <label className="check-label">
              <input
                type="checkbox"
                checked={fallback}
                onChange={(e) => setFallback(e.target.checked)}
              />
              CSS fallback'i zorla
            </label>
          </div>
          <div
            ref={stage}
            className={`${sceneClass} lab-stage`}
            style={sceneStyle}
          >
            {scene === "type" && (
              <div className="lab-type">
                LUDEX
                <br />
                OPTICAL
                <br />
                MATERIAL
                <br />
                123456789
              </div>
            )}
            <div
              className="lab-object lab-css"
              style={{ left: "4%", top: "8%" }}
            >
              <span>CSS blur</span>
            </div>
            <div className="lab-object" style={{ left: "4%", bottom: "8%" }}>
              <OpticalSurface
                material={materials["Qore reference"]}
                renderer={fallback ? "css" : "auto"}
              />
              <span>Qore referans parametreleri</span>
            </div>
            <div
              ref={lens}
              className="lab-lens"
              style={{ left: `${position.x}%`, top: `${position.y}%` }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = {
                  x: e.clientX,
                  y: e.clientY,
                  px: position.x,
                  py: position.y,
                };
              }}
              onPointerMove={(e) => {
                if (!drag.current || !stage.current) return;
                const r = stage.current.getBoundingClientRect();
                setPosition({
                  x: Math.max(
                    15,
                    Math.min(
                      85,
                      drag.current.px +
                        ((e.clientX - drag.current.x) / r.width) * 100,
                    ),
                  ),
                  y: Math.max(
                    20,
                    Math.min(
                      80,
                      drag.current.py +
                        ((e.clientY - drag.current.y) / r.height) * 100,
                    ),
                  ),
                });
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
            >
              <OpticalSurface
                material={m}
                renderer={fallback ? "css" : "auto"}
                onRenderer={setRenderer}
              />
              <span>
                <Move size={19} />
                Ludex mercek
              </span>
            </div>
          </div>
          <div className="form-grid lab-position">
            <label>
              Mercek X
              <input
                type="range"
                min={15}
                max={85}
                value={position.x}
                onChange={(e) =>
                  setPosition((p) => ({ ...p, x: Number(e.target.value) }))
                }
              />
            </label>
            <label>
              Mercek Y
              <input
                type="range"
                min={20}
                max={80}
                value={position.y}
                onChange={(e) =>
                  setPosition((p) => ({ ...p, y: Number(e.target.value) }))
                }
              />
            </label>
          </div>
          <section className="lab-block">
            <h2>Akışkan geometri</h2>
            <div className={`${sceneClass} lab-union`} style={sceneStyle}>
              <div className="union-shape">
                <OpticalSurface
                  material={m}
                  shape={unionShape}
                  renderer={fallback ? "css" : "auto"}
                />
              </div>
            </div>
            <label>
              Şekillerin mesafesi
              <input
                type="range"
                min={35}
                max={180}
                value={gap}
                onChange={(e) => setGap(Number(e.target.value))}
              />
            </label>
            <p className="muted small">
              Tek smooth-union SDF alanı ve aynı geometriye bağlı kırılma
              haritası; üst üste binen iki kutu değil.
            </p>
          </section>
          <section className="lab-block">
            <h2>Liquid Navigation Indicator</h2>
            <div className={`${sceneClass} lab-nav-stage`} style={sceneStyle}>
              <FluidNav
                className="lab-fluid-nav"
                label="Optik test navigasyonu"
                active={active}
                elasticity={m.elasticity}
              >
                {["Keşfet", "Koleksiyonum", "İncelemeler", "Podyum"].map(
                  (t) => (
                    <button
                      key={t}
                      aria-current={active === t ? "page" : undefined}
                      onClick={() => setActive(t)}
                    >
                      {t}
                    </button>
                  ),
                )}
              </FluidNav>
              <div className="lab-controls">
                <button className="lab-control">
                  <OpticalSurface material={m} />
                  <span>Buton</span>
                </button>
                <button
                  role="switch"
                  aria-checked={switchOn}
                  aria-label="Cam anahtar"
                  className={`lab-switch ${switchOn ? "on" : ""}`}
                  onClick={() => setSwitchOn((v) => !v)}
                >
                  <OpticalSurface material={m} />
                  <span />
                </button>
                <label>
                  Slider
                  <input
                    aria-label="Cam slider"
                    type="range"
                    value={range}
                    onChange={(e) => setRange(Number(e.target.value))}
                  />
                </label>
              </div>
            </div>
          </section>
          <section className="lab-block">
            <h2>Optik doğrulama alanı</h2>
            <p className="muted small">
              Güç dışında aynı parametreler. Izgara çizgileri gerçekten yer
              değiştiriyorsa kırılma aktif.
            </p>
            <div className="lab-proof scene-grid" data-testid="proof-scene">
              <div className="lab-proof-lens" data-testid="proof-lens">
                <OpticalSurface
                  material={{ ...proofMaterial, strength: proofStrength }}
                  renderer={fallback ? "css" : "auto"}
                />
              </div>
            </div>
            <label>
              Kırılma testi{" "}
              <input
                aria-label="Kırılma testi"
                type="range"
                min={0}
                max={50}
                value={proofStrength}
                onChange={(e) => setProofStrength(Number(e.target.value))}
              />
            </label>
            <button className="button glass" onClick={measure}>
              60 kare ölç (statik)
            </button>
            {renderMs !== null && (
              <p>
                Ortalama rAF aralığı: {renderMs.toFixed(2)} ms · bu
                cihaz/oturum; GPU iş süresi değildir.
              </p>
            )}
          </section>
        </div>
        <aside className="lab-inspector smoked-glass">
          <h2>
            <SlidersHorizontal size={21} /> Material Inspector
          </h2>
          <label>
            Malzeme
            <select
              value={profile}
              onChange={(e) =>
                chooseProfile(e.target.value as keyof typeof materials)
              }
            >
              {Object.keys(materials).map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          {controls.map(([key, label, min, max, step]) => (
            <label key={key}>
              <span>
                {label}
                <b>{m[key].toFixed(step < 0.1 ? 3 : step < 1 ? 1 : 0)}</b>
              </span>
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={m[key]}
                onChange={(e) =>
                  setM((v) => ({ ...v, [key]: Number(e.target.value) }))
                }
              />
            </label>
          ))}
          <button className="button primary" onClick={save}>
            <Download size={18} />
            Preset'i dışa aktar
          </button>
          <p className="muted small">
            SVG backdrop yalnızca desteklenen tarayıcılarda kullanılır. CSS
            fallback gerçek deformasyon değildir. Parametreler görsel yaklaşım
            değerleridir.
          </p>
        </aside>
      </section>
    </main>
  );
}
