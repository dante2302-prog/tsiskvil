import { useEffect, useRef } from "react";

/**
 * CursorFx - a soft glow that gently follows the mouse.
 * Native cursor untouched. Mouse only; disabled with prefers-reduced-motion.
 */

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, select, textarea, label, summary, [data-cursor="hover"]';

export default function CursorFx() {
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    if (!glow) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let raf = 0;
    let active = false;
    let hovered = false;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let gx = x;
    let gy = y;

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!active) {
        active = true;
        gx = x;
        gy = y;
        glow.classList.add("cursor-glow-visible");
      }
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = e.target as Element | null;
      const isInteractive = !!target?.closest?.(INTERACTIVE_SELECTOR);
      if (isInteractive !== hovered) {
        hovered = isInteractive;
        glow.classList.toggle("cursor-glow-hover", hovered);
      }
    };

    const hide = () => {
      active = false;
      glow.classList.remove("cursor-glow-visible");
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const tick = () => {
      raf = 0;
      if (!active) return;
      gx += (x - gx) * 0.12;
      gy += (y - gy) * 0.12;
      glow.style.transform = `translate3d(${gx}px, ${gy}px, 0) translate(-50%, -50%)`;
      if (Math.abs(x - gx) > 0.1 || Math.abs(y - gy) > 0.1) {
        raf = requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) hide();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerover", onPointerOver, { passive: true });
    window.addEventListener("blur", hide);
    document.documentElement.addEventListener("mouseleave", hide);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerover", onPointerOver);
      window.removeEventListener("blur", hide);
      document.documentElement.removeEventListener("mouseleave", hide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return <div ref={glowRef} className="cursor-glow" aria-hidden="true" />;
}
