/*
 * O que ela sabe fazer. As chaves são as marcas; `emotion` e `gesture` são os nomes que a página da
 * personagem conhece. Com `when`, a IA pode usar; sem ele, a reação é só do app.
 */

export type Look = {
  emotion?: readonly [group: string, name: string];
  gesture?: string;
  /** Para onde os olhos vão, de -1 a 1. */
  gaze?: readonly [x: number, y: number];
  /** Controles do modelo, por nome. */
  params?: Readonly<Record<string, number>>;
  /** Quando a IA usa: vai na instrução dela. */
  when?: string;
};

export const REACTIONS = {
  happy: {
    emotion: ["Alegria", "Sorriso aberto"],
    gesture: "Bounce",
    when: "deu certo ou é boa notícia",
  },
  agreeing: { emotion: ["Alegria", "Sorriso leve"], gesture: "Nod", when: "confirmando um pedido" },
  playful: { emotion: ["Alegria", "Sorriso de lado"], gesture: "Wink", when: "brincadeira" },
  surprised: { emotion: ["Surpresa", "Admirada"], gesture: "Flinch", when: "algo inesperado" },
  shy: { emotion: ["Timidez", "Corada"], gesture: "Tilt", when: "elogiaram você, ou você errou" },
  worried: {
    emotion: ["Preocupação", "Aflita"],
    gesture: "Droop",
    when: "atraso, falha ou algo pede atenção",
  },
  thinking: { gaze: [0.7, 0.8], params: { ParamBrowRY: 0.6, ParamAngleZ: -9 } },
  listening: { gaze: [0, -0.7], params: { ParamBrowLY: 0.5, ParamBrowRY: 0.5, ParamAngleZ: 7 } },
  /* Um toque nela. */
  giggling: { emotion: ["Alegria", "Gargalhada"], gesture: "Giggle" },
  /* O sorriso de quando ela termina de responder. */
  pleased: { emotion: ["Alegria", "Sorriso leve"] },
  attentive: {},
  idle: {},
} as const satisfies Record<string, Look>;

export type ReactionName = keyof typeof REACTIONS;

/** Só as que a IA pode pedir: uma marca inventada não faz nada. */
export function isReaction(name: string): name is ReactionName {
  return Object.hasOwn(REACTIONS, name) && "when" in REACTIONS[name as ReactionName];
}
