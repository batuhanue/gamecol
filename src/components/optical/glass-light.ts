"use client";
import { useEffect } from "react";
export function useGlassLight(motion: boolean) {
  useEffect(() => {
    // While content moves beneath fixed navigation, avoid re-filtering the
    // entire backdrop. A single style change at each end of a scroll.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const root = document.documentElement;
    const idle = () => {
      delete root.dataset.ludexScrolling;
      timer = undefined;
    };
    const scroll = () => {
      if (!timer) root.dataset.ludexScrolling = "";
      clearTimeout(timer);
      timer = setTimeout(idle, 130);
    };
    document.addEventListener("scroll", scroll, {
      passive: true,
      capture: true,
    });
    const stop = () => {
      document.removeEventListener("scroll", scroll, true);
      clearTimeout(timer);
      idle();
    };
    if (!motion) return stop;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      target: HTMLElement | null = null,
      x = 0;
    const paint = () => {
      frame = 0;
      if (!target?.isConnected || reduce.matches) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty(
        "--optic-x",
        Math.round((100 * (x - r.left)) / Math.max(1, r.width)) + "%",
      );
    };
    const move = (event: PointerEvent) => {
      if (
        reduce.matches ||
        !(event.target instanceof Element) ||
        (event.pointerType === "touch" && event.type === "pointermove")
      )
        return;
      target = event.target.closest<HTMLElement>(".optical-nav");
      x = event.clientX;
      if (target && !frame) frame = requestAnimationFrame(paint);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", move, { passive: true });
    return () => {
      stop();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", move);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [motion]);
}
