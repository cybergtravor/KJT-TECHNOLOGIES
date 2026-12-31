/**
 * =====================================================================
 * SITE INTERACTIONS — progressive enhancement, one set of listeners
 * =====================================================================
 * Opt in with class names; content is fully usable without JavaScript.
 *   .reveal      fades/slides in when scrolled into view
 *   .tilt-card   tilts slightly towards the pointer (mouse only)
 *   .magnetic    drifts a few pixels towards the pointer (mouse only)
 *   .spotlight   radial highlight that follows the pointer (sets --mx/--my)
 *
 * Under prefers-reduced-motion nothing moves: reveals show immediately and
 * the pointer effects are switched off. Call initInteractions() once; it
 * returns a cleanup function.
 * =====================================================================
 */

export function initInteractions(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');

  // --- Scroll reveal -----------------------------------------------------
  // The hiding CSS only applies under .js-reveal, so content never stays
  // hidden if this script fails or is blocked.
  root.classList.add('js-reveal');
  // threshold 0: reveal as soon as any part enters the viewport. A ratio threshold would
  // never be met by blocks taller than the screen (long card grids on phones).
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0 }
  );
  const watch = (scope: ParentNode) => {
    scope.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)').forEach((el) => {
      if (motion.matches) el.classList.add('is-visible');
      else io.observe(el);
    });
  };
  watch(document);
  // Pages are rendered by React after navigation: watch for new elements.
  const mo = new MutationObserver((records) => {
    for (const r of records)
      r.addedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        if (n.matches('.reveal:not(.is-visible)')) {
          if (motion.matches) n.classList.add('is-visible');
          else io.observe(n);
        }
        watch(n);
      });
  });
  mo.observe(document.body, { childList: true, subtree: true });

  // --- Pointer effects (tilt, magnetic, spotlight) --------------------------
  let frame = 0;
  let last: PointerEvent | null = null;
  let tilted: HTMLElement | null = null;
  let pulled: HTMLElement | null = null;

  const reset = (el: HTMLElement | null, kind: 'tilt' | 'magnet') => {
    if (!el) return;
    if (kind === 'tilt') el.style.removeProperty('transform');
    else el.style.removeProperty('translate');
  };

  const apply = () => {
    frame = 0;
    const e = last;
    if (!e) return;
    const target = e.target instanceof Element ? e.target : null;

    const card = target?.closest<HTMLElement>('.tilt-card') || null;
    if (tilted && tilted !== card) reset(tilted, 'tilt');
    tilted = card;
    if (card) {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(900px) rotateX(${(-py * 4).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg) translateY(-2px)`;
    }

    const mag = target?.closest<HTMLElement>('.magnetic') || null;
    if (pulled && pulled !== mag) reset(pulled, 'magnet');
    pulled = mag;
    if (mag) {
      const r = mag.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      mag.style.translate = `${(dx * 0.18).toFixed(1)}px ${(dy * 0.28).toFixed(1)}px`;
    }

    const spot = target?.closest<HTMLElement>('.spotlight') || null;
    if (spot) {
      const r = spot.getBoundingClientRect();
      spot.style.setProperty('--mx', `${e.clientX - r.left}px`);
      spot.style.setProperty('--my', `${e.clientY - r.top}px`);
    }
  };

  const onMove = (e: PointerEvent) => {
    if (motion.matches || !fine.matches || e.pointerType !== 'mouse') return;
    last = e;
    if (!frame) frame = requestAnimationFrame(apply);
  };
  const onLeaveWindow = () => {
    reset(tilted, 'tilt');
    reset(pulled, 'magnet');
    tilted = pulled = null;
  };
  const onMotionChange = () => {
    if (motion.matches) {
      onLeaveWindow();
      document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
    }
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerleave', onLeaveWindow);
  motion.addEventListener('change', onMotionChange);

  return () => {
    io.disconnect();
    mo.disconnect();
    if (frame) cancelAnimationFrame(frame);
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerleave', onLeaveWindow);
    motion.removeEventListener('change', onMotionChange);
    root.classList.remove('js-reveal');
  };
}
