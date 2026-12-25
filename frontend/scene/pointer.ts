import type { Piece } from "@/lib/puzzle";

const DRAG_THRESHOLD = 6;

interface Handlers {
  /** The white piece under this point, if there is one. */
  grab(x: number, y: number): Piece | null;
  hover(x: number, y: number): void;
  leave(): void;
  tap(x: number, y: number): void;
  dragStart(piece: Piece, x: number, y: number): void;
  dragMove(x: number, y: number): void;
  dragEnd(dropped: boolean): void;
  /** Turns the camera, in pixels moved. */
  turn(dx: number, dy: number): void;
  /** Above 1 moves away, below 1 moves closer. */
  zoom(factor: number): void;
}

/**
 * Sorts pointer input into taps, piece drags and camera moves. A drag that
 * starts on a white piece carries it, and any other drag turns the camera.
 */
export function listen(canvas: HTMLCanvasElement, on: Handlers, signal: AbortSignal) {
  const down = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number; piece: Piece | null } | null = null;
  let mode: "press" | "carry" | "turn" | null = null;
  let spread = 0;

  const finish = (dropped: boolean) => {
    if (mode === "carry") on.dragEnd(dropped);
    mode = null;
    start = null;
  };
  const gap = () => {
    const [a, b] = [...down.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };

  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button === 1) return;
    canvas.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    down.set(event.pointerId, point);
    if (down.size === 1) {
      const piece = event.button === 0 ? on.grab(point.x, point.y) : null;
      start = { ...point, piece };
      mode = "press";
    } else {
      // A second finger means the camera, so put down whatever was held.
      finish(false);
      mode = "turn";
      spread = gap();
    }
  }, { signal });

  canvas.addEventListener("pointermove", (event) => {
    const last = down.get(event.pointerId);
    if (!last) {
      if (event.pointerType === "mouse") on.hover(event.clientX, event.clientY);
      return;
    }
    const dx = event.clientX - last.x, dy = event.clientY - last.y;
    down.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (mode === "press" && start) {
      if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < DRAG_THRESHOLD) return;
      mode = start.piece ? "carry" : "turn";
      if (start.piece) on.dragStart(start.piece, start.x, start.y);
    }
    if (mode === "carry") on.dragMove(event.clientX, event.clientY);
    if (mode === "turn") {
      on.turn(dx / down.size, dy / down.size);
      if (down.size > 1) {
        const now = gap();
        if (now && spread) on.zoom(spread / now);
        spread = now;
      }
    }
  }, { signal });

  const up = (event: PointerEvent) => {
    if (!down.delete(event.pointerId)) return;
    if (down.size) {
      spread = gap();
      return;
    }
    if (mode === "press" && event.type === "pointerup" && event.button === 0) {
      on.tap(event.clientX, event.clientY);
    }
    finish(event.type === "pointerup");
  };
  canvas.addEventListener("pointerup", up, { signal });
  canvas.addEventListener("pointercancel", up, { signal });
  canvas.addEventListener("pointerleave", () => on.leave(), { signal });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    on.zoom(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.0022));
  }, { signal, passive: false });
}
