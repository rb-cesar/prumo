// Pede ao modelo maior, no Ollama deste PC, outras formas de dizer a mesma frase.

export type Rewriter = {
  rewrite(frase: string, count: number): Promise<string[]>;
  sameMeaning(original: string, rewrite: string): Promise<boolean>;
};

export function ollamaRewriter(url: string, model: string): Rewriter {
  const ask = async (instruction: string, content: string, format: object, temperature: number) => {
    const response = await fetch(`${url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        stream: false,
        format,
        options: { temperature },
        messages: [
          { role: "system", content: instruction },
          { role: "user", content },
        ],
      }),
    }).catch(() => {
      throw new Error(`O Ollama não respondeu em ${url}. Ele está aberto?`);
    });
    if (!response.ok) throw new Error(`O Ollama recusou o pedido. O modelo ${model} está baixado?`);
    const { message } = await response.json();
    return JSON.parse(message.content);
  };
  const object = (properties: object) => ({
    type: "object",
    properties,
    required: Object.keys(properties),
  });

  return {
    async rewrite(frase, count) {
      const answer = await ask(
        `Reescreva a frase de ${count} jeitos diferentes, em português do Brasil, como alguém digitando no celular. ` +
          "Mantenha o sentido, os números, os dias, as horas e os nomes exatamente como estão.",
        frase,
        object({ frases: { type: "array", items: { type: "string" } } }),
        0.9,
      );
      return Array.isArray(answer.frases) ? answer.frases.map(String) : [];
    },
    async sameMeaning(original, rewrite) {
      const answer = await ask(
        "As duas frases pedem exatamente a mesma coisa, com o mesmo quê, quanto e quando?",
        `1: ${original}\n2: ${rewrite}`,
        object({ mesmoSentido: { type: "boolean" } }),
        0,
      );
      return answer.mesmoSentido === true;
    },
  };
}
