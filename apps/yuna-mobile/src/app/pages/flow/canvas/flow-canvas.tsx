import { StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Svg from "react-native-svg";
import { DotGrid } from "./dot-grid";
import { NodeTile } from "./node-tile";
import type { CanvasLink, Tile } from "./types";
import type { Canvas } from "./use-canvas";
import { type CanvasEvents, useCanvasGestures } from "./use-canvas-gestures";
import { DraftWire, Stub, Wire, WireCount } from "./wire";

type Props = {
  canvas: Canvas;
  tiles: Tile[];
  links: CanvasLink[];
  selectedNode: string | null;
  selectedLink: number | null;
  events: CanvasEvents;
};

/** O diagrama: os fios embaixo, os cards em cima e os dedos valendo na área toda. */
export function FlowCanvas({ canvas, tiles, links, selectedNode, selectedLink, events }: Props) {
  const shapes = tiles.map(({ id, ports }) => ({ id, ports }));
  const gesture = useCanvasGestures(canvas, shapes, links, events);
  const { width, height } = canvas.size;
  const isFree = (id: string, port: string) =>
    !links.some((link) => link.from === id && link.port === port);

  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        className="flex-1 overflow-hidden"
        onLayout={({ nativeEvent }) =>
          canvas.resize(nativeEvent.layout.width, nativeEvent.layout.height)
        }
      >
        <DotGrid canvas={canvas} />
        {/* Fora do fluxo do desenho: o tamanho dele não pode mudar o da área. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            {links.map((link, index) => (
              <Wire
                key={`${link.from}:${link.port}:${link.to}`}
                link={link}
                canvas={canvas}
                isSelected={selectedLink === index}
              />
            ))}
            <DraftWire canvas={canvas} />
          </Svg>
        </View>
        {tiles.flatMap((tile) =>
          tile.ports
            .filter((port) => isFree(tile.id, port))
            .map((port) => (
              <Stub key={`${tile.id}:${port}`} id={tile.id} port={port} canvas={canvas} />
            )),
        )}
        {/* Por baixo dos cards, para não tampar o nome deles. */}
        {links.map((link) => (
          <WireCount key={`${link.from}:${link.to}`} link={link} canvas={canvas} />
        ))}
        {tiles.map((tile) => (
          <NodeTile
            key={tile.id}
            tile={tile}
            canvas={canvas}
            isSelected={selectedNode === tile.id}
          />
        ))}
      </View>
    </GestureDetector>
  );
}
