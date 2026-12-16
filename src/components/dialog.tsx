"use client";
import { useLayoutEffect, useRef } from "react";
import { ChevronLeft, X } from "lucide-react";
import { playUiSound } from "@/lib/ui-sound";
import { enter, leave } from "./sheet-motion";
let dialogs = 0;
let previousOverflow = "";
// A mount shorter than this is React checking effects, not a person.
const REAL_OPEN_MS = 50;
export default function Dialog({
  children,
  title,
  onClose,
  wide = false,
  variant = "",
  back = false,
}: {
  children: React.ReactNode;
  title: string;
  onClose: () => void;
  wide?: boolean;
  variant?: string;
  back?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    opening = useRef(true);
  // Layout effect: its cleanup runs while the dialog is still in the
  // document, so the exit can start from what is on screen.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    const trigger =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null,
      openedAt = performance.now();
    let live = true;
    d.showModal();
    d.dataset.state = "opening";
    opening.current = true;
    playUiSound("open");
    if (dialogs++ === 0) previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    enter(d).then(() => {
      if (!live) return;
      d.dataset.state = "open";
      opening.current = false;
    });
    return () => {
      live = false;
      if (--dialogs === 0) document.body.style.overflow = previousOverflow;
      const real = performance.now() - openedAt > REAL_OPEN_MS;
      if (real) leave(d);
      d.dataset.state = "closed";
      d.close();
      if (real) playUiSound("close");
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      onScroll={({ currentTarget: sheet }) => {
        const past = sheet.scrollTop > 56;
        if (past !== sheet.hasAttribute("data-scrolled"))
          sheet.toggleAttribute("data-scrolled", past);
      }}
      className={`sheet ${wide ? "wide" : ""} ${variant}`}
      onCancel={(e) => {
        // The dialog stays open until React removes it, so its exit starts
        // from the surface that is on screen and state never disagrees.
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A press that lands on the backdrop while the sheet is still
        // arriving is the tail of the press that opened it.
        if (e.target !== e.currentTarget || opening.current) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          onClose();
      }}
      aria-label={title}
    >
      <button
        className="icon-button glass close-button"
        onClick={onClose}
        aria-label="Kapat"
      >
        {back ? <ChevronLeft size={20} /> : <X size={20} />}
      </button>
      {children}
    </dialog>
  );
}
