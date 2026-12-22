import {
  argumentNamesOf,
  BLOCKS,
  blockOf,
  bodyWithFields,
  type FlowBlockFamily,
  type FlowDiagram,
  type FlowEdge,
  type FlowLinkOutcome,
  type FlowNode,
  type FlowNodeType,
  type FlowPort,
  isSameEdge,
  link,
  portsOf,
  requireNode,
  starterBody,
  undeliveredFields,
} from "trama-engine";
import { ValidationError } from "../helpers/application-error";
import { ServiceBase } from "./_service.base";

type Position = { x: number; y: number };

/** Onde o bloco novo entra. */
export type BlockPlace =
  /** Solto, num ponto do diagrama. */
  | { kind: "free"; position: Position }
  /** Ligado à saída de outro. Sem `position`, fica logo abaixo dele. */
  | { kind: "after"; from: string; port: FlowPort; position?: Position }
  /** No meio de uma ligação que já existe. */
  | { kind: "between"; edge: FlowEdge };

export type AddedBlock = { diagram: FlowDiagram; nodeId: string };

/** O tamanho de um bloco no diagrama, contando o respiro até o próximo. */
export const BLOCK_WIDTH = 184;
const COLUMN_STEP = 208;
const ROW_STEP = 216;
/** Os dois lados de uma decisão abrem para os lados. */
const SIDE_SHIFT: Record<FlowPort, number> = { out: 0, yes: -104, no: 104 };

/** Mexe no diagrama: cada método devolve outro diagrama, e quem chama guarda. */
export class FlowEditingService extends ServiceBase {
  /** Os blocos que existem, na ordem em que aparecem para escolher. */
  listBlockTypes(): Array<{ type: FlowNodeType; family: FlowBlockFamily }> {
    return BLOCKS.map(({ type, family }) => ({ type, family }));
  }

  add(diagram: FlowDiagram, type: FlowNodeType, place: BlockPlace): AddedBlock {
    const nodeId = this.nextId(diagram);
    const roomy = place.kind === "between" ? this.withRoomBelow(diagram, place.edge) : diagram;
    const node = {
      id: nodeId,
      type,
      asksFirst: false,
      position: this.freeSpot(roomy, this.positionOf(diagram, place), place.kind),
      settings: blockOf(type).initialSettings,
    } as FlowNode;
    const withNode = { ...roomy, nodes: [...roomy.nodes, node] };
    const linked = this.linkPlaced(withNode, node, place);
    return { diagram: this.withStarterScript(linked, node), nodeId };
  }

  /** Liga dois blocos, ou diz por que não dá. */
  connect(diagram: FlowDiagram, edge: FlowEdge): FlowLinkOutcome {
    return link(diagram, edge);
  }

  /** Troca um bloco inteiro: os ajustes, a posição ou o "pedir ok". */
  replace(diagram: FlowDiagram, node: FlowNode): FlowDiagram {
    const nodes = diagram.nodes.map((other) => (other.id === node.id ? node : other));
    return { ...diagram, nodes };
  }

  /** Tira o bloco e as ligações dele. */
  removeNode(diagram: FlowDiagram, nodeId: string): FlowDiagram {
    return {
      nodes: diagram.nodes.filter((node) => node.id !== nodeId),
      edges: diagram.edges.filter((edge) => edge.from !== nodeId && edge.to !== nodeId),
    };
  }

  removeEdge(diagram: FlowDiagram, edge: FlowEdge): FlowDiagram {
    return { ...diagram, edges: diagram.edges.filter((other) => !isSameEdge(other, edge)) };
  }

  /** Põe no `return` do script o que os próximos blocos esperam e ele não entrega. */
  fillScript(diagram: FlowDiagram, nodeId: string): FlowDiagram {
    const node = requireNode(diagram, nodeId);
    if (node.type !== "script") return diagram;
    const fields = undeliveredFields(diagram, nodeId, node.settings.sampleOutput ?? {});
    const body = bodyWithFields(node.settings.body, fields, argumentNamesOf(diagram, nodeId));
    return this.replace(diagram, { ...node, settings: { ...node.settings, body } });
  }

  /** Para as ligações que o próprio editor faz: num bloco novo, elas sempre cabem. */
  private withEdge(diagram: FlowDiagram, edge: FlowEdge): FlowDiagram {
    const outcome = link(diagram, edge);
    if (!outcome.ok) throw new ValidationError(outcome.reason);
    return outcome.diagram;
  }

  private linkPlaced(diagram: FlowDiagram, node: FlowNode, place: BlockPlace): FlowDiagram {
    if (place.kind === "free") return diagram;
    if (place.kind === "after") {
      return this.withEdge(diagram, { from: place.from, port: place.port, to: node.id });
    }
    const { from, port, to } = place.edge;
    const [firstPort = "out"] = portsOf(node.type);
    const withoutEdge = this.removeEdge(diagram, place.edge);
    const withBefore = this.withEdge(withoutEdge, { from, port, to: node.id });
    return this.withEdge(withBefore, { from: node.id, port: firstPort, to });
  }

  /** O script nasce escrito, já entregando o que o próximo bloco espera. */
  private withStarterScript(diagram: FlowDiagram, node: FlowNode): FlowDiagram {
    if (node.type !== "script") return diagram;
    const settings = { ...node.settings, body: starterBody(diagram, node.id) };
    return this.replace(diagram, { ...node, settings });
  }

  private positionOf(diagram: FlowDiagram, place: BlockPlace): Position {
    if (place.kind === "free") return place.position;
    if (place.kind === "between") return requireNode(diagram, place.edge.to).position;
    const from = requireNode(diagram, place.from).position;
    return place.position ?? { x: from.x + SIDE_SHIFT[place.port], y: from.y + ROW_STEP };
  }

  /** Desce tudo o que vem depois da ligação, para o bloco novo caber no meio. */
  private withRoomBelow(diagram: FlowDiagram, edge: FlowEdge): FlowDiagram {
    const movedIds = new Set<string>();
    const visit = (nodeId: string) => {
      if (movedIds.has(nodeId)) return;
      movedIds.add(nodeId);
      for (const next of diagram.edges) if (next.from === nodeId) visit(next.to);
    };
    visit(edge.to);
    const nodes = diagram.nodes.map((node) => {
      if (!movedIds.has(node.id)) return node;
      return { ...node, position: { x: node.position.x, y: node.position.y + ROW_STEP } };
    });
    return { ...diagram, nodes };
  }

  /**
   * O ponto pedido ou, se já há um bloco ali, o primeiro vazio: abaixo para um bloco solto, porque o
   * fluxo se lê de cima para baixo, e ao lado para um que se liga a outro.
   */
  private freeSpot(
    diagram: FlowDiagram,
    wanted: Position,
    placeKind: BlockPlace["kind"],
  ): Position {
    const step = placeKind === "free" ? { x: 0, y: ROW_STEP } : { x: COLUMN_STEP, y: 0 };
    const isTaken = ({ x, y }: Position) =>
      diagram.nodes.some(
        ({ position }) =>
          Math.abs(position.x - x) < BLOCK_WIDTH && Math.abs(position.y - y) < ROW_STEP - 40,
      );
    let spot = wanted;
    while (isTaken(spot)) spot = { x: spot.x + step.x, y: spot.y + step.y };
    return spot;
  }

  /** Ids curtos, que nunca voltam a ser usados enquanto o bloco existir: `n1`, `n2`… */
  private nextId(diagram: FlowDiagram): string {
    const numbers = diagram.nodes.map((node) => Number(node.id.slice(1)) || 0);
    return `n${Math.max(0, ...numbers) + 1}`;
  }
}
