'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useRef } from 'react';
import { css } from 'styled-system/css';
import { useRegisterControls } from './controls';

type View = { scale: number; x: number; y: number };

const MAX_SCALE = 6;

// The enlarged view of a chart drawn in HTML (the month grids and bar lists):
// the content is laid out at a comfortable size, then fitted to the width.
// Wheel or pinch zooms around the pointer, dragging pans, reset fits again.
export function ZoomPan({
  children,
  minWidth = 1000,
}: {
  children: ReactNode;
  minWidth?: number;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ scale: 1, x: 0, y: 0 });
  const fit = useRef(1);

  const apply = useCallback(() => {
    const el = content.current;
    const box = frame.current;
    if (!el || !box) return;
    const { scale, x, y } = view.current;
    el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    box.dataset.scale = scale.toFixed(3);
    box.dataset.x = x.toFixed(1);
    box.dataset.y = y.toFixed(1);
  }, []);

  // Keep some of the content on screen whatever the pan
  const clamp = useCallback((next: View): View => {
    const box = frame.current;
    const el = content.current;
    if (!box || !el) return next;
    const width = el.offsetWidth * next.scale;
    const height = el.offsetHeight * next.scale;
    const margin = 80;
    return {
      scale: next.scale,
      x: Math.min(
        Math.max(next.x, Math.min(0, box.clientWidth - width) - margin),
        margin,
      ),
      y: Math.min(
        Math.max(next.y, Math.min(0, box.clientHeight - height) - margin),
        margin,
      ),
    };
  }, []);

  const reset = useCallback(() => {
    const box = frame.current;
    const el = content.current;
    if (!box || !el) return;
    fit.current = Math.min(1, box.clientWidth / el.offsetWidth);
    view.current = { scale: fit.current, x: 0, y: 0 };
    apply();
  }, [apply]);

  // Zoom by a factor around a point in the frame (its centre by default)
  const zoomAt = useCallback(
    (factor: number, px?: number, py?: number) => {
      const box = frame.current;
      if (!box) return;
      const { scale, x, y } = view.current;
      const next = Math.min(
        MAX_SCALE,
        Math.max(fit.current * 0.5, scale * factor),
      );
      const cx = px ?? box.clientWidth / 2;
      const cy = py ?? box.clientHeight / 2;
      view.current = clamp({
        scale: next,
        x: cx - ((cx - x) / scale) * next,
        y: cy - ((cy - y) / scale) * next,
      });
      apply();
    },
    [apply, clamp],
  );

  useEffect(() => {
    reset();
    const box = frame.current;
    if (!box) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = box.getBoundingClientRect();
      zoomAt(
        Math.exp(-event.deltaY * 0.0015),
        event.clientX - rect.left,
        event.clientY - rect.top,
      );
    };

    const pointers = new Map<number, { x: number; y: number }>();
    let pinch: { distance: number; mx: number; my: number } | null = null;

    const pinchState = () => {
      const [a, b] = [...pointers.values()];
      const rect = box.getBoundingClientRect();
      return {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        mx: (a.x + b.x) / 2 - rect.left,
        my: (a.y + b.y) / 2 - rect.top,
      };
    };

    const onDown = (event: PointerEvent) => {
      box.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) pinch = pinchState();
      box.style.cursor = 'grabbing';
    };

    const onMove = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      const point = { x: event.clientX, y: event.clientY };
      pointers.set(event.pointerId, point);

      if (pointers.size === 1) {
        const { scale, x, y } = view.current;
        view.current = clamp({
          scale,
          x: x + point.x - last.x,
          y: y + point.y - last.y,
        });
        apply();
      } else if (pointers.size === 2 && pinch) {
        const next = pinchState();
        const { scale, x, y } = view.current;
        // Pan with the midpoint, then zoom around it
        view.current = {
          scale,
          x: x + next.mx - pinch.mx,
          y: y + next.my - pinch.my,
        };
        zoomAt(next.distance / pinch.distance, next.mx, next.my);
        pinch = next;
      }
    };

    const onUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) box.style.cursor = '';
    };

    box.addEventListener('wheel', onWheel, { passive: false });
    box.addEventListener('pointerdown', onDown);
    box.addEventListener('pointermove', onMove);
    box.addEventListener('pointerup', onUp);
    box.addEventListener('pointercancel', onUp);
    const resize = new ResizeObserver(() => reset());
    resize.observe(box);

    return () => {
      box.removeEventListener('wheel', onWheel);
      box.removeEventListener('pointerdown', onDown);
      box.removeEventListener('pointermove', onMove);
      box.removeEventListener('pointerup', onUp);
      box.removeEventListener('pointercancel', onUp);
      resize.disconnect();
    };
  }, [apply, clamp, reset, zoomAt]);

  const controls = useMemo(
    () => ({ reset, zoom: (factor: number) => zoomAt(factor) }),
    [reset, zoomAt],
  );
  useRegisterControls(controls);

  return (
    <div
      ref={frame}
      data-zoompan=""
      className={css({
        position: 'absolute',
        inset: '0',
        overflow: 'hidden',
        touchAction: 'none',
        cursor: 'grab',
        userSelect: 'none',
        borderRadius: '16px',
        bg: 'panel',
      })}
    >
      <div
        ref={content}
        style={{ minWidth }}
        className={css({
          width: 'max-content',
          transformOrigin: '0 0',
          padding: '2',
          willChange: 'transform',
        })}
      >
        {children}
      </div>
    </div>
  );
}
