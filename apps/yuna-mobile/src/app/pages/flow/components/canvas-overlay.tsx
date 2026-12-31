/* O que fica por cima do diagrama: o "+", o zoom, o menu do que foi tocado e "Executar fluxo". */

import { View } from "react-native";
import { Glyph } from "@/app/components/atoms/glyph";
import { GLYPHS } from "@/app/components/atoms/glyph-paths";
import { Text } from "@/app/components/atoms/text";
import { Touchable } from "@/app/components/atoms/touchable";
import { Approvals } from "@/app/components/organisms/approvals/approvals";
import { colors } from "@/app/styles/tokens";
import type { useFlowPage } from "../use-flow-page";
import { CanvasButton } from "./canvas-button";
import { SelectionMenu } from "./selection-menu";

type Page = ReturnType<typeof useFlowPage>;

function Menu({ state, view, actions, controls }: Page) {
  const { selection } = state;
  if (selection === null || view.menuAt === null) return null;
  const choices =
    selection.kind === "node"
      ? [
          { label: "Abrir", path: GLYPHS.edit, onPress: () => controls.openStep(selection.id) },
          {
            label: "Excluir",
            path: GLYPHS.trash,
            isDanger: true,
            onPress: () => actions.removeNode(selection.id),
          },
        ]
      : [
          {
            label: "No meio",
            path: GLYPHS.plus,
            onPress: () => actions.insertOnWire(selection.index),
          },
          {
            label: "Excluir fio",
            path: GLYPHS.trash,
            isDanger: true,
            onPress: () => actions.removeWire(selection.index),
          },
        ];
  return <SelectionMenu x={view.menuAt.x} y={view.menuAt.y} choices={choices} />;
}

function Empty({ onPress }: { onPress: () => void }) {
  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 top-[30%] items-center gap-2.5">
      <Touchable
        accessibilityRole="button"
        accessibilityLabel="Adicionar o primeiro passo"
        onPress={onPress}
        className="h-24 w-24 items-center justify-center rounded-[18px] border-2 border-dashed border-muted"
      >
        <Glyph path={GLYPHS.plus} color={colors.muted} size={34} />
      </Touchable>
      <Text variant="strong">Adicionar o primeiro passo</Text>
    </View>
  );
}

export function CanvasOverlay(page: Page) {
  const { state, view, controls, canvas, actions } = page;
  return (
    <>
      {view.isEmpty && state.status === "ready" ? <Empty onPress={controls.add} /> : null}
      <Menu {...page} />
      <View pointerEvents="box-none" className="absolute left-3 right-[68px] top-3 gap-2">
        {state.message === null ? null : (
          <View className="rounded-xl border border-line bg-surface px-3 py-2">
            <Text variant="danger">{state.message}</Text>
          </View>
        )}
        {view.flow === null ? null : <Approvals flowId={view.flow.id} />}
      </View>
      <View className="absolute right-3 top-3">
        <CanvasButton label="Adicionar card" path={GLYPHS.plus} size={24} onPress={controls.add} />
      </View>
      <View className="absolute bottom-[18px] left-3 flex-row gap-1.5">
        <CanvasButton label="Ver tudo" path={GLYPHS.fit} onPress={() => canvas.seeAll()} />
        <CanvasButton label="Aproximar" path={GLYPHS.zoomIn} onPress={() => canvas.zoomBy(1.25)} />
        <CanvasButton label="Afastar" path={GLYPHS.zoomOut} onPress={() => canvas.zoomBy(0.8)} />
      </View>
      {view.isEmpty ? null : (
        <View className="absolute bottom-4 right-4">
          <Touchable
            wave="on-accent"
            accessibilityRole="button"
            onPress={() => void actions.execute()}
            className="min-h-12 flex-row items-center gap-2 rounded-full bg-accent px-5"
          >
            <Glyph path={GLYPHS.play} color={colors["on-accent"]} size={16} strokeWidth={2.2} />
            <Text variant="strong" className="text-on-accent">
              Executar fluxo
            </Text>
          </Touchable>
        </View>
      )}
    </>
  );
}
