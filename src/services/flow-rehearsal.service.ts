import {
  type FlowDiagram,
  type RehearsedDiagram,
  rehearseScripts,
  type ScriptSandbox,
} from "trama-engine";
import { WorkerScriptSandbox } from "../infra/script-sandbox/worker-script-sandbox";
import { ServiceBase } from "./_service.base";

/** O ensaio dos scripts com os dados de exemplo. Não grava nada nem faz o que as saídas fariam. */
export class FlowRehearsalService extends ServiceBase {
  private readonly scripts: ScriptSandbox;

  constructor(scripts: ScriptSandbox = new WorkerScriptSandbox()) {
    super();
    this.scripts = scripts;
  }

  rehearse(diagram: FlowDiagram): Promise<RehearsedDiagram> {
    return rehearseScripts(diagram, this.scripts);
  }

  /**
   * Traz para `current` o que os scripts devolveram no ensaio de `rehearsed`. Um script que mudou
   * enquanto o ensaio rodava fica como está: o próximo ensaio cuida dele.
   */
  adoptSamples(current: FlowDiagram, rehearsed: FlowDiagram): FlowDiagram {
    const nodes = current.nodes.map((node) => {
      const other = rehearsed.nodes.find((candidate) => candidate.id === node.id);
      if (node.type !== "script" || other?.type !== "script") return node;
      const hasSameBody = node.settings.body === other.settings.body;
      return hasSameBody ? { ...node, settings: other.settings } : node;
    });
    return { ...current, nodes };
  }
}
