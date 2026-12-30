/* Os dedos no diagrama: arrastar um card, puxar um fio, mover a vista, aproximar e tocar. */

import { Gesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  type Hit,
  hitTest,
  inWorld,
  type Point,
  type Port,
  type Shape,
  zoomAround,
} from "./geometry";
import type { CanvasLink } from "./types";
import type { Canvas } from "./use-canvas";

const DRAG_AFTER = 7;

export type CanvasEvents = {
  onTap: (hit: Hit) => void;
  onMoved: (id: string, position: Point) => void;
  /** O fio foi solto em `to` ou, no vazio, em `at`. */
  onDropped: (from: string, port: Port, to: string | null, at: Point) => void;
  /** A vista mexeu: o menu preso a um card deixa de valer. */
  onPanned: () => void;
};

export function useCanvasGestures(
  canvas: Canvas,
  shapes: Shape[],
  links: CanvasLink[],
  events: CanvasEvents,
) {
  const { view, positions, draft } = canvas;
  const held = useSharedValue<Hit>({ kind: "background" });
  const origin = useSharedValue<Point>({ x: 0, y: 0 });
  const startScale = useSharedValue(1);
  const { onTap, onMoved, onDropped, onPanned } = events;

  const hitAt = (x: number, y: number): Hit => {
    "worklet";
    return hitTest(inWorld({ x, y }, view.value), shapes, links, positions.value);
  };

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(DRAG_AFTER)
    .onBegin((event) => {
      const hit = hitAt(event.x, event.y);
      held.value = hit;
      const card = hit.kind === "node" ? positions.value[hit.id] : null;
      origin.value = card ?? { x: view.value.x, y: view.value.y };
    })
    .onStart(() => {
      scheduleOnRN(onPanned);
    })
    .onUpdate((event) => {
      const hit = held.value;
      const { k } = view.value;
      if (hit.kind === "node") {
        const x = origin.value.x + event.translationX / k;
        const y = origin.value.y + event.translationY / k;
        positions.value = { ...positions.value, [hit.id]: { x, y } };
      } else if (hit.kind === "port") {
        const to = inWorld({ x: event.x, y: event.y }, view.value);
        draft.value = { from: hit.id, port: hit.port, to };
      } else {
        const x = origin.value.x + event.translationX;
        const y = origin.value.y + event.translationY;
        view.value = { x, y, k };
      }
    })
    .onEnd((event) => {
      const hit = held.value;
      if (hit.kind === "node") {
        const position = positions.value[hit.id];
        if (position) scheduleOnRN(onMoved, hit.id, position);
      }
      if (hit.kind === "port") {
        const target = hitAt(event.x, event.y);
        const to = target.kind === "node" || target.kind === "port" ? target.id : null;
        scheduleOnRN(onDropped, hit.id, hit.port, to, inWorld(event, view.value));
      }
    })
    .onFinalize(() => {
      draft.value = null;
    });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = view.value.k;
      scheduleOnRN(onPanned);
    })
    .onUpdate((event) => {
      const center = { x: event.focalX, y: event.focalY };
      view.value = zoomAround(view.value, startScale.value * event.scale, center);
    });

  const tap = Gesture.Tap()
    .maxDistance(DRAG_AFTER)
    .onEnd((event) => {
      scheduleOnRN(onTap, hitAt(event.x, event.y));
    });

  return Gesture.Simultaneous(pinch, Gesture.Race(pan, tap));
}
