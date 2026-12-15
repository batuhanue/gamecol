"use client";
import { useCallback, useEffect, useState } from "react";
import {
  configureUiSound,
  cueForActivation,
  defaultSound,
  playUiSound,
  readSoundPreference,
  sectionPitch,
  SoundPreference,
  soundKey,
  unlockUiSound,
} from "@/lib/ui-sound";

const interactive =
  'button, a[href], summary, input, select, textarea, label, [role="button"], [role="tab"], [role="switch"], [role="link"], [role="menuitem"], [role="option"]';
const travelKeys = new Set([
  "Tab",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

// Cues lean gently toward the control's side of the screen.
function panOf(el: Element) {
  const r = el.getBoundingClientRect();
  if (!innerWidth || !r.width) return 0;
  return ((r.left + r.width / 2) / innerWidth - 0.5) * 0.5;
}

// One delegated owner for interface sounds: components keep their markup
// and the cue follows the control's own semantics.
export function useUiSound() {
  const [sound, setState] = useState<SoundPreference>(defaultSound);
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(soundKey);
    } catch {}
    const initial = readSoundPreference(stored);
    setState(initial);
    configureUiSound(initial);
    let keyboard = false;
    const unlock = () => unlockUiSound();
    const onKey = (e: KeyboardEvent) => {
      keyboard = travelKeys.has(e.key);
      if (e.key !== "Escape") unlock();
    };
    const onPointer = () => {
      keyboard = false;
      unlock();
    };
    const onClick = (e: MouseEvent) => {
      unlock();
      if (!(e.target instanceof Element)) return;
      const el = e.target.closest(interactive);
      if (!el || el.matches(":disabled, [aria-disabled='true']")) return;
      const nav = el.closest("nav"),
        cue = cueForActivation({
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute("type"),
          role: el.getAttribute("role"),
          checked: el instanceof HTMLInputElement ? el.checked : undefined,
          ariaChecked: el.getAttribute("aria-checked"),
          ariaCurrent: el.getAttribute("aria-current"),
          inNav: !!nav,
        });
      if (!cue) return;
      // Each section of the dock rings at its own step of the scale.
      const pitch =
        cue === "navigate" && nav
          ? sectionPitch(
              [...nav.querySelectorAll<Element>("button")].indexOf(el),
            )
          : 1;
      playUiSound(cue, { pan: panOf(el), pitch });
    };
    const onFocus = (e: FocusEvent) => {
      if (!keyboard || !(e.target instanceof Element)) return;
      if (e.target === document.body) return;
      playUiSound("move", { pan: panOf(e.target) });
    };
    const onInput = (e: Event) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || el.type !== "range") return;
      const min = Number(el.min || 0),
        max = Number(el.max || 100),
        f = max > min ? (Number(el.value) - min) / (max - min) : 0;
      playUiSound("tick", { pan: panOf(el), pitch: 0.8 + f * 0.5 });
    };
    const onChange = (e: Event) => {
      if (e.target instanceof HTMLSelectElement)
        playUiSound("select", { pan: panOf(e.target) });
    };
    const capture = { capture: true, passive: true };
    document.addEventListener("pointerdown", onPointer, capture);
    document.addEventListener("touchend", unlock, capture);
    document.addEventListener("keydown", onKey, capture);
    document.addEventListener("click", onClick, capture);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("input", onInput);
    document.addEventListener("change", onChange);
    return () => {
      document.removeEventListener("pointerdown", onPointer, capture);
      document.removeEventListener("touchend", unlock, capture);
      document.removeEventListener("keydown", onKey, capture);
      document.removeEventListener("click", onClick, capture);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("input", onInput);
      document.removeEventListener("change", onChange);
      configureUiSound({ ...defaultSound, enabled: false });
    };
  }, []);
  const setSound = useCallback((next: SoundPreference) => {
    setState(next);
    configureUiSound(next);
    // Called from the switch's own press: a valid moment to start audio.
    unlockUiSound();
    try {
      localStorage.setItem(soundKey, JSON.stringify(next));
    } catch {}
  }, []);
  return [sound, setSound] as const;
}
