"use client";
import { useLayoutEffect, useRef } from "react";
import { advance, Axis, spring } from "@/lib/motion";
import { materials } from "@/lib/optical";
import { OpticalSurface } from "./surface";
const dockMaterial = { ...materials.Liquid, radius: 28, tint: 0.17 };
const indicatorMaterial = {
  ...materials.Crystal,
  radius: 24,
  bezel: 12,
  strength: 18,
  tint: 0.16,
  dispersion: 0,
};
export function FluidNav({
  active,
  children,
  className,
  label,
  motion = true,
  opaque = false,
  elasticity = 1,
}: {
  active: string;
  children: React.ReactNode;
  className: string;
  label: string;
  motion?: boolean;
  opaque?: boolean;
  elasticity?: number;
}) {
  const nav = useRef<HTMLElement>(null),
    indicator = useRef<HTMLSpanElement>(null),
    axis = useRef<{
      left: Axis;
      right: Axis;
      top: number;
      height: number;
    } | null>(null),
    frame = useRef(0),
    target = useRef({ left: 0, right: 0, top: 0, height: 0 });
  useLayoutEffect(() => {
    const root = nav.current,
      el = indicator.current;
    if (!root || !el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0,
      baseWidth = 1;
    // The two edges still follow independent springs. Resize the optical
    // texture once per destination, never once per animation frame.
    el.style.transformOrigin = "left center";
    const paint = () => {
      const a = axis.current;
      if (!a) return;
      const scale = Math.max(8, a.right.value - a.left.value) / baseWidth;
      el.style.transform = `translate3d(${a.left.value}px,${a.top}px,0) scaleX(${scale})`;
      el.style.opacity = "1";
    };
    const elastic = Math.max(0.2, Math.min(1.5, elasticity));
    const soft = {
      stiffness: spring.gentle.stiffness / elastic,
      damping: spring.gentle.damping / Math.sqrt(elastic),
    };
    const tick = (now: number) => {
      frame.current = 0;
      const a = axis.current;
      if (!a) return;
      const t = target.current,
        dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      const toRight = t.left + t.right > a.left.value + a.right.value;
      a.left = advance(a.left, t.left, dt, toRight ? soft : spring.snappy);
      a.right = advance(a.right, t.right, dt, toRight ? spring.snappy : soft);
      a.top = t.top;
      a.height = t.height;
      paint();
      if (
        a.left.velocity ||
        a.right.velocity ||
        a.left.value !== t.left ||
        a.right.value !== t.right
      )
        frame.current = requestAnimationFrame(tick);
    };
    const measure = () => {
      const button = root.querySelector<HTMLElement>('[aria-current="page"]');
      if (!button || !root.clientWidth) {
        el.style.opacity = "0";
        return;
      }
      // Keep the lens in the nav's layout coordinates. Client rectangles
      // already include zoom and press transforms, so using them scales twice.
      const t = {
        left: button.offsetLeft,
        right: button.offsetLeft + button.offsetWidth,
        top: button.offsetTop,
        height: button.offsetHeight,
      };
      baseWidth = Math.max(1, button.offsetWidth);
      el.style.width = `${baseWidth}px`;
      el.style.height = `${t.height}px`;
      target.current = t;
      paint();
      if (!axis.current || !motion || reduce.matches) {
        if (frame.current) cancelAnimationFrame(frame.current);
        frame.current = 0;
        axis.current = {
          left: { value: t.left, velocity: 0 },
          right: { value: t.right, velocity: 0 },
          top: t.top,
          height: t.height,
        };
        paint();
      } else if (
        !frame.current &&
        (axis.current.left.value !== t.left ||
          axis.current.right.value !== t.right ||
          axis.current.top !== t.top)
      ) {
        last = 0;
        frame.current = requestAnimationFrame(tick);
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const item of root.querySelectorAll("button")) observer.observe(item);
    measure();
    reduce.addEventListener("change", measure);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", measure);
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [active, motion, elasticity]);
  return (
    <nav ref={nav} className={`${className} optical-nav`} aria-label={label}>
      <OpticalSurface
        material={dockMaterial}
        renderer={opaque ? "css" : "auto"}
      />
      <span ref={indicator} className="fluid-indicator" aria-hidden="true">
        <OpticalSurface
          material={indicatorMaterial}
          renderer={opaque ? "css" : "auto"}
          adaptive
        />
      </span>
      {children}
    </nav>
  );
}
