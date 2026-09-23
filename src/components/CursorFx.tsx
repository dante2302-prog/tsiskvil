import { useEffect, useRef } from "react";

/**
 * CursorFx — global cursor animation: smooth trailing dot + ring
 * (grows over interactive elements) and a ripple on every click/tap.
 * Touch devices get the tap ripple only; `prefers-reduced-motion` disables it all.
 */

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], input, select, textarea, label, summary, [data-cursor="hover"]';

const MAX_RIPPLES = 10;

export default function CursorFx() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const layer = layerRef.current;
    if (!dot || !ring || !layer) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) return;

    let raf = 0;
    let trailActive = false;
    let hovered = false;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    let dotX = x;
    let dotY = y;
    let ringX = x;
    let ringY = y;

    const activeRipples = new Set<HTMLElement>();

    const spawnRipple = (clientX: number, clientY: number) => {
      if (activeRipples.size >= MAX_RIPPLES) return;
      const el = document.createElement("div");
      el.className = "cursor-ripple";
      el.style.left = `${clientX}px`;
      el.style.top = `${clientY}px`;
      el.addEventListener("animationend", () => {
        activeRipples.delete(el);
        el.remove();
      });
      layer.appendChild(el);
      activeRipples.add(el);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX;
      y = e.clientY;
      if (!trailActive) {
        trailActive = true;
        dotX = ringX = x;
        dotY = ringY = y;
        dot.classList.add("cursor-fx-visible");
        ring.classList.add("cursor-fx-visible");
      }
    };

    const onPointerOver = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = e.target as Element | null;
      const isInteractive = !!target?.closest?.(INTERACTIVE_SELECTOR);
      if (isInteractive !== hovered) {
        hovered = isInteractive;
        ring.classList.toggle("cursor-fx-hover", hovered);
        dot.classList.toggle("cursor-fx-hover", hovered);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      spawnRipple(e.clientX, e.clientY);
    };

    const onMouseLeave = () => {
      trailActive = false;
      dot.classList.remove("cursor-fx-visible");
      ring.classList.remove("cursor-fx-visible");
    };

    const tick = () => {
      dotX += (x - dotX) * 0.35;
      dotY += (y - dotY) * 0.35;
      ringX += (x - ringX) * 0.16;
      ringY += (y - ringY) * 0.16;
      dot.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%)`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerover", onPointerOver, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.documentElement.addEventListener("mouseleave", onMouseLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerover", onPointerOver);
      window.removeEventListener("pointerdown", onPointerDown);
      document.documentElement.removeEventListener("mouseleave", onMouseLeave);
      activeRipples.forEach((el) => el.remove());
      activeRipples.clear();
    };
  }, []);

  return (
    <div ref={layerRef} className="cursor-fx-layer" aria-hidden="true">
      <div ref={ringRef} className="cursor-fx-ring" />
      <div ref={dotRef} className="cursor-fx-dot" />
    </div>
  );
}
