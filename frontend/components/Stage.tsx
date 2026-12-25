"use client";

import { useEffect, useEffectEvent, useRef, useState, type Dispatch } from "react";
import type { GameAction, GameState, Square } from "@/lib/puzzle";
import type { Sky } from "@/lib/settings";
import type { Stage as Scene } from "@/scene/stage";

interface Props {
  state: GameState;
  dispatch: Dispatch<GameAction>;
  sky: Sky;
  focused: Square | null;
  begun: boolean;
  /** Changes whenever the player asks for the starting view. */
  viewReset: number;
  onReady: () => void;
  onViewMoved: (moved: boolean) => void;
  /** 3D isn't available here, or the graphics card gave up. */
  onFail: () => void;
}

/** Matches the layout in globals.css that puts the controls beside the board. */
const SIDEWAYS = "(max-height: 30rem) and (min-width: 35rem)";

/** Space the board leaves for the controls above and below it. */
function margins(box: HTMLElement) {
  if (matchMedia(SIDEWAYS).matches) return [14, 14] as const;
  const height = (selector: string) =>
    box.parentElement?.querySelector<HTMLElement>(selector)?.offsetHeight ?? 0;
  return [height(".topbar") + 12, height(".hud") - 24] as const;
}

export default function Stage(props: Props) {
  const { state, sky, focused, begun, viewReset } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const ready = useEffectEvent(() => props.onReady());
  const fail = useEffectEvent(() => props.onFail());
  const viewMoved = useEffectEvent((moved: boolean) => props.onViewMoved(moved));
  const { dispatch } = props;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    let gone = false;
    let made: Scene | undefined;
    // A fresh canvas each time, since a disposed one can't be drawn on again.
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    box.append(canvas);

    import("@/scene/stage")
      .then(({ createStage }) =>
        createStage(canvas, {
          dispatch,
          onViewMoved: (moved) => viewMoved(moved),
          onLost: () => fail(),
        }),
      )
      .then((built) => {
        made = built;
        if (gone) return built.dispose();
        setScene(built);
        ready();
      })
      .catch((error) => {
        if (gone) return;
        console.warn("The 3D board didn't load, so here is the flat one.", error);
        fail();
      });

    return () => {
      gone = true;
      made?.dispose();
      canvas.remove();
      setScene(null);
    };
  }, [dispatch]);

  useEffect(() => scene?.recolour(sky), [scene, sky]);
  useEffect(() => scene?.update(state), [scene, state]);
  useEffect(() => scene?.focus(focused), [scene, focused]);
  useEffect(() => {
    if (begun) scene?.begin();
  }, [scene, begun]);
  useEffect(() => {
    if (viewReset) scene?.resetView();
  }, [scene, viewReset]);
  useEffect(() => {
    const box = boxRef.current;
    if (!scene || !box) return;
    const measure = () => scene.setMargins(...margins(box));
    measure();
    const observer = new ResizeObserver(measure);
    box.parentElement
      ?.querySelectorAll(".topbar, .hud")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [scene]);

  return <div ref={boxRef} className="stage" data-ready={scene ? true : undefined} />;
}
