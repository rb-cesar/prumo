import {
  argumentNamesOf,
  blockOf,
  bodyWithFields,
  type FlowDiagram,
  type FlowEdge,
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
  add(diagram: FlowDiagram, type: FlowNodeType, place: BlockPlace): AddedBlock {
    const nodeId = this.nextId(diagram);
    const roomy = place.kind === "between" ? this.withRoomBelow(diagram, place.edge) : diagram;
    const node = {
      id: nodeId,
      type,
      asksFirst: false,
      position: this.freeSpot(roomy, this.positionOf(diagram, place)),
      settings: blockOf(type).initialSettings,
    } as FlowNode;
    const withNode = { ...roomy, nodes: [...roomy.nodes, node] };
    const linked = this.linkPlaced(withNode, node, place);
    return { diagram: this.withStarterScript(linked, node), nodeId };
  }

  connect(diagram: FlowDiagram, edge: FlowEdge): FlowDiagram {
    const outcome = link(diagram, edge);
    if (!outcome.ok) throw new ValidationError(outcome.reason);
    return outcome.diagram;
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

  /**
   * Traz para `current` o que os scripts devolveram no ensaio de `rehearsed`. Um script que mudou
   * enquanto o ensaio rodava fica como está: o próximo ensaio cuida dele.
   */
  withSampleOutputs(current: FlowDiagram, rehearsed: FlowDiagram): FlowDiagram {
    const nodes = current.nodes.map((node) => {
      const other = rehearsed.nodes.find((candidate) => candidate.id === node.id);
      if (node.type !== "script" || other?.type !== "script") return node;
      return node.settings.body === other.settings.body
        ? { ...node, settings: other.settings }
        : node;
    });
    return { ...current, nodes };
  }

  private linkPlaced(diagram: FlowDiagram, node: FlowNode, place: BlockPlace): FlowDiagram {
    if (place.kind === "free") return diagram;
    if (place.kind === "after") {
      return this.connect(diagram, { from: place.from, port: place.port, to: node.id });
    }
    const { from, port, to } = place.edge;
    const [firstPort = "out"] = portsOf(node.type);
    const withoutEdge = this.removeEdge(diagram, place.edge);
    const withBefore = this.connect(withoutEdge, { from, port, to: node.id });
    return this.connect(withBefore, { from: node.id, port: firstPort, to });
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

  /** O ponto pedido ou, se já há um bloco ali, o primeiro vazio à direita. */
  private freeSpot(diagram: FlowDiagram, wanted: Position): Position {
    const isTaken = (x: number) =>
      diagram.nodes.some(
        ({ position }) =>
          Math.abs(position.x - x) < BLOCK_WIDTH && Math.abs(position.y - wanted.y) < ROW_STEP - 40,
      );
    let x = wanted.x;
    while (isTaken(x)) x += COLUMN_STEP;
    return { x, y: wanted.y };
  }

  /** Ids curtos, que nunca voltam a ser usados enquanto o bloco existir: `n1`, `n2`… */
  private nextId(diagram: FlowDiagram): string {
    const numbers = diagram.nodes.map((node) => Number(node.id.slice(1)) || 0);
    return `n${Math.max(0, ...numbers) + 1}`;
  }
}
