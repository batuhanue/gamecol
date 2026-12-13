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
    if (!motion || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return stop;
    let frame = 0,
      target: HTMLElement | null = null,
      x = 0,
      y = 0;
    const paint = () => {
      frame = 0;
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty("--pointer-x", `${x - r.left}px`);
      target.style.setProperty("--pointer-y", `${y - r.top}px`);
      target.style.setProperty(
        "--optic-x",
        `${((x - r.left) / (r.width || 1)) * 100}%`,
      );
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      target = (event.target as HTMLElement).closest<HTMLElement>(
        ".glass,.optical-nav,.button,.vault-metrics,.vault-rating",
      );
      x = event.clientX;
      y = event.clientY;
      if (target && !frame) frame = requestAnimationFrame(paint);
    };
    const press = (event: PointerEvent) => {
      target = (event.target as HTMLElement).closest<HTMLElement>(
        "button,.glass,.vault-metrics",
      );
      x = event.clientX;
      y = event.clientY;
      if (frame) cancelAnimationFrame(frame);
      paint();
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", press, { passive: true });
    return () => {
      stop();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", press);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [motion]);
}
