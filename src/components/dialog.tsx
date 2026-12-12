"use client";
import { useEffect, useRef } from "react";
import { ChevronLeft, X } from "lucide-react";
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
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    d?.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      d?.close();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`sheet ${wide ? "wide" : ""} ${variant}`}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            onClose();
        }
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
