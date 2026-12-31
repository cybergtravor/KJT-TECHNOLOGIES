/**
 * =====================================================================
 * NETWORK CANVAS — animated hero background
 * =====================================================================
 * Drifting nodes joined by fine lines, in the brand's electric blue on
 * deep navy. Original artwork drawn in code (no images, no libraries).
 *
 * - Parallax: nodes sit on three depth layers that shift with the pointer
 *   (desktop) — nearer layers move more.
 * - Spotlight: links and nodes near the pointer brighten.
 * - Respects prefers-reduced-motion: one still frame, no animation.
 * - Pauses when off screen or when the tab is hidden (saves battery).
 * - Decorative only: aria-hidden, pointer-events none.
 * =====================================================================
 */
import React, { useEffect, useRef } from 'react';

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  depth: number; // 0.35 (far) … 1 (near)
  r: number;
}

const LINK = 150; // px: maximum distance for a connecting line

export const NetworkCanvas: React.FC<{ className?: string }> = ({ className = '' }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motion.matches;
    let w = 0;
    let h = 0;
    let nodes: Node[] = [];
    let frame = 0;
    let visible = true;
    // Pointer position relative to the canvas centre (-1…1) and in px for the spotlight.
    const pointer = { nx: 0, ny: 0, tx: 0, ty: 0, x: -9999, y: -9999 };

    const seed = () => {
      const count = Math.min(140, Math.max(36, Math.round((w * h) / 8500)));
      nodes = Array.from({ length: count }, () => {
        const depth = [0.35, 0.65, 1][Math.floor(Math.random() * 3)];
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 0.22 * depth,
          vy: (Math.random() - 0.5) * 0.22 * depth,
          depth,
          r: 0.8 + depth * 1.6,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      // Ease the parallax offset towards the pointer.
      pointer.nx += (pointer.tx - pointer.nx) * 0.06;
      pointer.ny += (pointer.ty - pointer.ny) * 0.06;
      const shift = (n: Node) => [n.x - pointer.nx * 26 * n.depth, n.y - pointer.ny * 18 * n.depth];
      const pos = nodes.map(shift);

      for (let i = 0; i < nodes.length; i++) {
        const [ax, ay] = pos[i];
        for (let j = i + 1; j < nodes.length; j++) {
          if (Math.abs(nodes[i].depth - nodes[j].depth) > 0.31) continue; // link within or between adjacent layers
          const [bx, by] = pos[j];
          const dx = ax - bx;
          const dy = ay - by;
          const d2 = dx * dx + dy * dy;
          if (d2 > LINK * LINK) continue;
          const near = Math.hypot((ax + bx) / 2 - pointer.x, (ay + by) / 2 - pointer.y) < 170;
          const a = (1 - Math.sqrt(d2) / LINK) * (near ? 0.6 : 0.3) * Math.min(nodes[i].depth, nodes[j].depth);
          ctx.strokeStyle = `rgba(0,185,241,${a.toFixed(3)})`;
          ctx.lineWidth = near ? 1 : 0.7;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }
      for (let i = 0; i < nodes.length; i++) {
        const [x, y] = pos[i];
        const near = Math.hypot(x - pointer.x, y - pointer.y) < 140;
        ctx.fillStyle = near ? 'rgba(255,255,255,0.95)' : `rgba(0,185,241,${(0.35 + nodes[i].depth * 0.45).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, nodes[i].r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const step = () => {
      frame = 0;
      for (const n of nodes) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = w + 20;
        else if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20;
        else if (n.y > h + 20) n.y = -20;
      }
      draw();
      schedule();
    };

    const schedule = () => {
      if (!reduced && visible && !document.hidden && !frame) frame = requestAnimationFrame(step);
    };
    const stop = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.tx = (pointer.x / rect.width - 0.5) * 2;
      pointer.ty = (pointer.y / rect.height - 0.5) * 2;
      if (reduced) return;
      schedule();
    };
    const onLeave = () => {
      pointer.x = pointer.y = -9999;
      pointer.tx = pointer.ty = 0;
    };
    const onMotion = () => {
      reduced = motion.matches;
      if (reduced) {
        stop();
        pointer.nx = pointer.ny = pointer.tx = pointer.ty = 0;
        draw();
      } else schedule();
    };
    const onVisibility = () => (document.hidden ? stop() : schedule());

    const host = canvas.parentElement || canvas;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else stop();
    });
    io.observe(canvas);
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    host.addEventListener('pointermove', onPointer);
    host.addEventListener('pointerleave', onLeave);
    motion.addEventListener('change', onMotion);
    document.addEventListener('visibilitychange', onVisibility);
    resize();
    schedule();

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', onPointer);
      host.removeEventListener('pointerleave', onLeave);
      motion.removeEventListener('change', onMotion);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
};
