/* Porta: ler os fluxos ligados. */

import type { Flow } from "../model/flow.ts";

/** Os fluxos que estão observando. */
export type ActiveFlows = { listActive(): Promise<Flow[]> };
