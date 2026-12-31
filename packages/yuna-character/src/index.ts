/* O que o servidor e o app usam. O que desenha a personagem é a outra porta, `./native`. */

export { beforeCue, reactionsIn, withoutCues } from "./cues.ts";
export {
  type Character,
  HOLD_IN_MS,
  Orchestrator,
  type Reply,
  type Situation,
} from "./orchestrator.ts";
export { HOW_SHE_REACTS, WHO_SHE_IS } from "./persona.ts";
export { isReaction, type Look, REACTIONS, type ReactionName } from "./reactions.ts";
