"use client";
import { useEffect } from "react";
export function useGlassLight(motion: boolean) {
  useEffect(() => {
    if (!motion) return;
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
        ".glass,.optical-nav,.button",
      );
      x = event.clientX;
      y = event.clientY;
      if (target && !frame) frame = requestAnimationFrame(paint);
    };
    const press = (event: PointerEvent) => {
      target = (event.target as HTMLElement).closest<HTMLElement>(
        "button,.glass",
      );
      x = event.clientX;
      y = event.clientY;
      if (frame) cancelAnimationFrame(frame);
      paint();
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerdown", press, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerdown", press);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [motion]);
}
