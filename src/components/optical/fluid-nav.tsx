"use client";
import { useLayoutEffect, useRef } from "react";
import { advance, arrival, Axis, spring } from "@/lib/motion";
import { materials } from "@/lib/optical";
import { playUiSound, sectionPitch } from "@/lib/ui-sound";
import { OpticalSurface } from "./surface";
const dockMaterial = { ...materials.Liquid, radius: 28, tint: 0.36 };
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
    target = useRef({ left: 0, right: 0, top: 0, height: 0 }),
    shown = useRef(active);
  useLayoutEffect(() => {
    const root = nav.current,
      el = indicator.current;
    if (!root || !el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0;
    // The two edges follow independent springs and the lens takes their
    // real width, so its ends stay round and its rim stays even while it
    // stretches (a scaleX turned the ends into ellipses and thickened the
    // rim at 1.87x). The optical map is still made once per destination:
    // data-rest names the resting width and the surface stretches only the
    // map's middle between its true-size ends.
    const paint = () => {
      const a = axis.current;
      if (!a) return;
      el.style.width = `${Math.max(8, a.right.value - a.left.value)}px`;
      el.style.transform = `translate3d(${a.left.value}px,${a.top}px,0)`;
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
      el.dataset.rest = String(Math.max(1, button.offsetWidth));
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
    // The lens speaks for itself: the glass slides while it travels and
    // the section's bar rings when its leading edge lands, panned from
    // where it left to where it arrives. Only a visible lens, only when
    // the destination changed, never on first paint or resize.
    const announce = (from: { left: Axis; right: Axis }) => {
      const t = target.current,
        button = root.querySelector<HTMLElement>('[aria-current="page"]');
      if (!button || !root.clientWidth) return;
      const box = root.getBoundingClientRect(),
        scale = box.width / Math.max(1, root.offsetWidth),
        side = (x: number) =>
          innerWidth ? ((box.left + x * scale) / innerWidth - 0.5) * 0.5 : 0,
        toRight = t.left + t.right > from.left.value + from.right.value,
        travel =
          motion && !reduce.matches
            ? toRight
              ? arrival(from.right, t.right, spring.snappy)
              : arrival(from.left, t.left, spring.snappy)
            : 0,
        land = side((t.left + t.right) / 2);
      playUiSound("navigate", {
        pitch: sectionPitch(
          [...root.querySelectorAll(":scope > button")].indexOf(button),
        ),
        pan: travel ? side((from.left.value + from.right.value) / 2) : land,
        panTo: land,
        travel,
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    for (const item of root.querySelectorAll("button")) observer.observe(item);
    const moved = shown.current !== active,
      from = axis.current && {
        left: { ...axis.current.left },
        right: { ...axis.current.right },
      };
    shown.current = active;
    measure();
    if (moved && from) announce(from);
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
          stretch
        />
      </span>
      {children}
    </nav>
  );
}
