// O que cada etapa ensina. Os valores são os de `treinar.py`, `pipeline.ts` e do diário (doc/diary/ia-no-chat.md):
// mudou lá, mude aqui.
export type Terms = [term: string, text: string][];

export const STAGES = {
  coletar: {
    title: "Coletar",
    summary: "Juntar frases suas, cada uma com a resposta certa.",
    terms: [
      [
        "Gabarito",
        "A resposta certa de uma frase. Ex.: “paguei 30 de pão” é um gasto de R$ 30, nome Pão.",
      ],
      [
        "Formato",
        "O modelo responde em JSON: uma lista de itens com ação, nome, valor, envelope, dias, hora.",
      ],
      ["Quantas", "Para começar, umas 100 frases. Variedade ensina mais que quantidade."],
    ],
  },
  separar: {
    title: "Separar",
    summary: "Guardar uma parte para a prova, que nunca é ensinada.",
    terms: [
      [
        "Por quê",
        "Se o modelo estudar as perguntas da prova, ele decora e a nota mente (overfitting).",
      ],
      ["Quanto", "Perto de metade para a prova e metade para o treino."],
      ["Trava", "Frase de treino com mais de 0,8 de semelhança com uma da prova é descartada."],
    ],
  },
  variantes: {
    title: "Gerar variantes",
    summary: "Multiplicar cada frase de treino, para o modelo aprender o jeito.",
    terms: [
      ["Por código", "Até 15 por frase. Troca valor, hora, dia e nome, e o gabarito muda junto."],
      [
        "Pela IA",
        "Até 5 por frase, com o qwen2.5:7b do Ollama. Só vale se mantiver números, dias e nomes.",
      ],
      ["Frases geradas", "Além das suas, o treino usa 8.000 frases feitas por programa."],
    ],
  },
  ensaio: {
    title: "Ensaio",
    summary: "Rodar poucos passos para ver se funciona e cabe na placa. Não ensina nada.",
    terms: [
      ["Passo", "Um ajuste do modelo, feito depois de ler 8 frases."],
      [
        "O que olhar",
        "“s/passo” é o tempo de cada ajuste; “memoria” é o quanto da placa (8 GB) está em uso.",
      ],
      [
        "O que houve",
        "No último treino a placa só encheu depois de uns cem passos, e o passo foi de 6,5 para até 24 segundos. " +
          "Agora o treino deixa 1 GB da placa livre, testa o maior caso antes de começar e, se faltar memória, repete o " +
          "passo ou pausa sem perder o que fez. Isso ainda não rodou na placa; o ensaio longo, de 200, é o que confirma.",
      ],
    ],
  },
  treino: {
    title: "Treino",
    summary: "O modelo lê os exemplos e vai se corrigindo. Leva horas.",
    terms: [
      ["Modelo base", "Qwen3.5-0.8B, com 863,8 milhões de parâmetros (os números internos)."],
      [
        "LoRA",
        "O modelo fica congelado e só peças novas, ao lado, aprendem: 10,8 milhões (1,25%). " +
          "Posto r = 16 (o tamanho das peças), alpha = 32, dropout 5% (desliga partes ao acaso, para não decorar).",
      ],
      [
        "Exemplo",
        "Instruções, a frase com a data de hoje e a resposta certa. Só a resposta é cobrada.",
      ],
      [
        "Perda (loss)",
        "O quanto ele errou. O programa calcula para que lado ajustar e anda um pouco.",
      ],
      [
        "Taxa de aprendizado",
        "0,0002: o tamanho de cada ajuste. Sobe nos primeiros 5% dos passos e desce até zero (otimizador AdamW).",
      ],
      ["Lote × acúmulo", "1 × 8: lê uma frase por vez, para caber na placa, e ajusta a cada 8."],
      ["Época", "Uma leitura de todas as frases. São 2: com 8.000 frases, 2.000 ajustes."],
    ],
  },
  validacao: {
    title: "Validação",
    summary: "Frases à parte mostram se ele está aprendendo ou decorando.",
    terms: [
      ["Quais frases", "300 geradas por programa, que não entram no treino. Não são as suas."],
      ["Quando", "Ao fim de cada época. O modelo é salvo nesse momento."],
      [
        "Como ler",
        "O erro deve cair. Se o do treino cai e o da validação sobe, ele está decorando.",
      ],
    ],
  },
  prova: {
    title: "Prova e nota",
    summary: "Ele responde às frases guardadas e recebe a nota.",
    terms: [
      [
        "A prova fixa",
        "151 frases escritas à mão. Uma resposta só conta se todos os campos estiverem certos.",
      ],
      [
        "Antes e depois",
        "Sem treino, 24 de 151. O modelo atual, 137. Nas 19 frases suas de 30/11, foi de 2 para 18.",
      ],
      [
        "Suas frases",
        "As que você guardar para a prova: o modelo novo e o atual respondem, lado a lado.",
      ],
    ],
  },
  publicar: {
    title: "Publicar",
    summary: "Trocar o modelo em uso, só se o novo for melhor. Ainda é feito à mão.",
    terms: [
      ["Juntar", "As peças do LoRA são somadas ao modelo original (modelo/juntar.py)."],
      [
        "Converter",
        "O conversor do llama.cpp gera um arquivo GGUF, o formato que o servidor da IA lê.",
      ],
      ["Compactar", "Q8_0 guarda cada número em 8 bits: o arquivo fica com cerca de 812 MB."],
      [
        "Provar de novo",
        "Essa etapa já estragou pesos uma vez sem dar erro, então a prova é repetida no arquivo.",
      ],
      ["Passo a passo", "Comandos em doc/experiments/ia-local/gastos/treinado.md."],
    ],
  },
} satisfies Record<string, { title: string; summary: string; terms: Terms }>;

export type StageId = keyof typeof STAGES;
