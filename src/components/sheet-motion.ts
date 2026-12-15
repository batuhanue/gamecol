// Sheet lifecycle motion: opening → open → dismissing → closed.
//
// The path is chosen from the surface's real geometry, so entrance and exit
// mirror each other wherever the layout puts the dialog:
// - screen: covers the viewport (narrow detail). Opacity only, because a
//   transform would capture its fixed bars.
// - sheet: attached to the bottom edge. Rises from below on a spring with no
//   overshoot, so no gap opens under it, and drops back the same way.
// - panel: floats. Settles from 12px and 98.5% on the sheet spring, leaves by
//   sinking 6px while it fades.
//
// A closed <dialog> is removed by React at once. Its exit is played by an
// inert copy in a closed shadow root, shown in the top layer where the dialog
// was. The copy starts from the dialog's current visual state, so a close
// during the entrance continues from there. While it leaves it takes the
// pointer, so a second press cannot land on whatever lies under it. Tests,
// selectors and assistive technology never see it. With reduced motion,
// nothing moves and the dialog is simply gone.
import { spring, springCurve } from "@/lib/motion";

type Path = "screen" | "sheet" | "panel";
const curves = {
  sheet: springCurve(spring.sheet),
  snappy: springCurve(spring.snappy),
};
const exitMs = { screen: 180, sheet: 300, panel: 180 } as const;

export function stillMotion(el: Element) {
  return (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !!el.closest(".reduce-motion")
  );
}

function pathOf(r: DOMRect): Path {
  if (r.width >= innerWidth - 1 && r.height >= innerHeight - 1) return "screen";
  return innerHeight - r.bottom <= 12 ? "sheet" : "panel";
}

function play(
  el: Element,
  frames: Keyframe[],
  duration: number,
  easing: string,
): Animation {
  try {
    return el.animate(frames, { duration, easing, fill: "forwards" });
  } catch {
    // An engine without linear() easing still gets the same path.
    return el.animate(frames, {
      duration,
      easing: "ease-out",
      fill: "forwards",
    });
  }
}

// Entrance. Resolves when the surface has arrived (at once without motion).
export function enter(d: HTMLDialogElement): Promise<void> {
  if (stillMotion(d)) return Promise.resolve();
  const r = d.getBoundingClientRect(),
    path = pathOf(r);
  const a =
    path === "screen"
      ? play(d, [{ opacity: 0 }, { opacity: 1 }], 220, "ease-out")
      : path === "sheet"
        ? play(
            d,
            [
              { transform: `translateY(${Math.ceil(innerHeight - r.top)}px)` },
              { transform: "none" },
            ],
            curves.snappy.duration,
            curves.snappy.easing,
          )
        : play(
            d,
            [
              { opacity: 0, transform: "translateY(12px) scale(0.985)" },
              { opacity: 1, transform: "none" },
            ],
            curves.sheet.duration,
            curves.sheet.easing,
          );
  return a.finished.then(
    () => a.cancel(),
    () => undefined,
  );
}

// One parsed copy of the page's styles for the exit copies.
let styles: { count: number; sheet: CSSStyleSheet } | null = null;
function pageStyles() {
  const list = [...document.styleSheets];
  if (styles?.count === list.length) return styles.sheet;
  const css = list
    .map((s) => {
      try {
        return [...s.cssRules].map((r) => r.cssText).join("\n");
      } catch {
        return "";
      }
    })
    .join("\n");
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(css);
  styles = { count: list.length, sheet };
  return sheet;
}
// Stand-ins lend their selectors, never their own drawing.
let shells: CSSStyleSheet | null = null;
function shellStyles() {
  if (!shells) {
    shells = new CSSStyleSheet();
    shells.replaceSync(
      "[data-shell]::before,[data-shell]::after{content:none!important;display:none!important}",
    );
  }
  return shells;
}

// A copied node starts its CSS animations again from the first frame (a
// scene that faded in would blink out). Each copied animation takes the
// time of its original; one whose original already ended jumps to its end.
function holdAnimations(from: Element, to: Element) {
  const index = new Map<Element, number>();
  [from, ...from.querySelectorAll("*")].forEach((el, i) => index.set(el, i));
  const key = (a: Animation, i: number | undefined) =>
    `${i}|${(a.effect as KeyframeEffect | null)?.pseudoElement ?? ""}|${
      (a as CSSAnimation).animationName
    }`;
  const times = new Map<string, CSSNumberish | null>();
  for (const a of from.getAnimations({ subtree: true }))
    if ("animationName" in a) {
      const target = (a.effect as KeyframeEffect | null)?.target;
      if (target) times.set(key(a, index.get(target)), a.currentTime);
    }
  const copied = [to, ...to.querySelectorAll("*")],
    at = new Map<Element, number>();
  copied.forEach((el, i) => at.set(el, i));
  for (const a of to.getAnimations({ subtree: true })) {
    if (!("animationName" in a)) continue;
    const target = (a.effect as KeyframeEffect | null)?.target,
      k = key(a, target ? at.get(target) : undefined);
    try {
      if (times.has(k)) a.currentTime = times.get(k)!;
      else a.finish();
    } catch {
      // An endless animation cannot finish: leave it running.
    }
  }
}

// Exit. Called while the dialog is still open and in the document.
export function leave(d: HTMLDialogElement) {
  const parent = d.parentElement;
  if (!d.open || !parent || stillMotion(d) || !("showPopover" in d)) return;
  const r = d.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const path = pathOf(r),
    now = getComputedStyle(d),
    from = { opacity: Number(now.opacity), transform: now.transform };
  const host = document.createElement("div");
  host.className = "sheet-exit";
  host.setAttribute("popover", "manual");
  host.setAttribute("aria-hidden", "true");
  host.style.setProperty("--exit", exitMs[path] + "ms");
  const root = host.attachShadow({ mode: "closed" });
  try {
    root.adoptedStyleSheets = [pageStyles(), shellStyles()];
  } catch {
    return;
  }
  // Empty stand-ins for the ancestors keep descendant selectors matching
  // (.app.reduce-motion, .detail-sheet .micro-sheet …) without drawing.
  let shell: ParentNode = root;
  const chain: Element[] = [];
  for (
    let a: HTMLElement | null = parent;
    a && a !== document.body;
    a = a.parentElement
  )
    chain.unshift(a);
  for (const a of chain) {
    const s = a.cloneNode(false) as HTMLElement;
    s.removeAttribute("id");
    s.setAttribute("data-shell", "");
    s.style.display = "contents";
    shell.appendChild(s);
    shell = s;
  }
  const copy = d.cloneNode(true) as HTMLDialogElement;
  // Typed text that React holds only as a property.
  const live = d.querySelectorAll("input, textarea, select"),
    copied = copy.querySelectorAll("input, textarea, select");
  live.forEach((el, i) => {
    const c = copied[i] as HTMLInputElement | undefined;
    if (c) c.value = (el as HTMLInputElement).value;
  });
  copy.querySelectorAll("img").forEach((img) => {
    img.loading = "eager";
    img.decoding = "sync";
  });
  copy.setAttribute("open", "");
  copy.inert = true;
  Object.assign(copy.style, {
    position: "fixed",
    inset: "auto",
    left: r.left + "px",
    top: r.top + "px",
    width: r.width + "px",
    height: r.height + "px",
    maxWidth: "none",
    maxHeight: "none",
    margin: "0",
  });
  shell.appendChild(copy);
  parent.insertBefore(host, d);
  try {
    host.showPopover();
  } catch {
    host.remove();
    return;
  }
  copy.scrollTop = d.scrollTop;
  holdAnimations(d, copy);
  const to =
    path === "screen"
      ? { opacity: 0, transform: from.transform }
      : path === "sheet"
        ? {
            opacity: from.opacity,
            transform: `translateY(${Math.ceil(innerHeight - r.top)}px)`,
          }
        : { opacity: 0, transform: "translateY(6px) scale(0.985)" };
  const a = play(
    copy,
    [from, to],
    exitMs[path],
    path === "sheet" ? curves.snappy.easing : "cubic-bezier(0.4, 0, 1, 1)",
  );
  const done = () => host.remove();
  a.finished.then(done, done);
  // Never outlive the motion, whatever happens to the animation.
  setTimeout(done, exitMs[path] + 200);
}
