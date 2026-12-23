// Quem responde as frases. Todos têm a mesma forma, `ask(chave, mensagens)`, e a nota não sabe qual é.

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (body.error) throw new Error(JSON.stringify(body.error));
  return body;
}

/** llama-server já no ar. Sem `schema`, o formato da resposta fica livre. */
export const llamaServer =
  ({ url, schema, cachePrompt }) =>
  async (_key, messages) => {
    const body = await postJson(`${url}/v1/chat/completions`, {
      messages,
      temperature: 0,
      max_tokens: 600,
      cache_prompt: cachePrompt,
      chat_template_kwargs: { enable_thinking: false },
      ...(schema && {
        response_format: { type: "json_schema", json_schema: { schema, strict: true } },
      }),
    });
    return {
      text: body.choices[0].message.content,
      promptTokens: body.usage?.prompt_tokens ?? 0,
      timings: body.timings,
    };
  };

export const ollama =
  ({ url, model, schema }) =>
  async (_key, messages) => {
    const body = await postJson(`${url}/api/chat`, {
      model,
      stream: false,
      think: false,
      format: schema,
      options: { temperature: 0, num_ctx: 4096, num_predict: 600 },
      messages,
    });
    return { text: body.message.content, promptTokens: body.prompt_eval_count ?? 0 };
  };

/** Respostas gravadas antes (por modelo/responder.py). */
export const recordedAnswers = (answers) => async (key) => ({
  text: answers[key] ?? "",
  promptTokens: 0,
});
