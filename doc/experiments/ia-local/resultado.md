# Experimento: um modelo de ~1 bilhão dá conta do chat do Prumo?

**Data:** 2026-11-26. **Status:** experimento, fora do app. Nada daqui entra no código do Prumo.

## Pergunta

Um modelo pequeno, que talvez rode no celular, transforma uma frase em um plano de ações do Prumo (gasto, entrada, pendência, meta ou aporte)?

## Montagem

- **Modelo testado:** `qwen3.5:0.8b` (0,8 bilhão), licença Apache 2.0, baixado pelo Ollama. O download completo ocupa 1,3 GB no disco: 812 MB do modelo, 303 MB de um arquivo auxiliar de aceleração e 207 MB da parte de imagens. Para texto, o esperado é precisar só dos 812 MB (não conferido no celular).
- **Referência:** `qwen2.5:7b`, que já estava no PC. Não cabe no celular; serve para separar o que é falha das instruções do que é falha do tamanho.
- **PC:** Core 7 240H, 32 GB, RTX 5050.
- **Formato travado:** o modelo só consegue responder no desenho do plano. Temperatura zero, sem modo de raciocínio.
- **Divisão do trabalho:** o modelo copia as palavras de tempo ("sexta"); calcular a data ficaria com o app (o cálculo não foi feito aqui).
- **Frases:** 10 para ajustar as instruções, 30 na prova 1 e 20 na prova 2. **Todas escritas pelo assistente, nenhuma pelo dono do app.**
- **Frase certa:** número de ações certo e todos os campos que importam certos (tipo, valor, envelope do gasto, prazo, direção e meta). A descrição não é avaliada.

## Resultados

### Números que valem como medida (modelo sozinho)

| Modelo | Prova 1 (30) | Prova 2 (20) |
|---|---|---|
| 0,8 bilhão | **16** (53%) | **8** (40%) |
| 7 bilhões (referência) | **27** (90%) | **17** (85%) |

- No pequeno, os erros mais comuns foram o **tipo** (por exemplo, salário e Uber virando aporte), o **envelope** e o **prazo** que sumia.
- Ele inventou um valor uma vez na prova 1 ("gastei no mercado hoje" virou R$ 0) e nenhuma na prova 2.
- No PC: cerca de 0,35 s por frase, com uns 220 tokens por segundo na placa de vídeo, e 573 MB de memória em uso. **Isso não prevê a velocidade no celular.**

### Números contaminados (com regras no código)

| Arranjo | Ajuste (10) | Prova 1 (30) | Prova 2 (20) |
|---|---|---|---|
| 0,8 bilhão + regras | 10 | 29 | 18 |
| Só as regras, sem IA | 9 | 27 | 19 |

**Não use estes números para decidir.** Quem escreveu as regras foi quem escreveu as frases. Na prova 1, as falhas já tinham sido vistas antes das regras. A prova 2 foi escrita antes do código, mas por quem sabia que ia escrevê-lo, e várias palavras das frases ("pinguei", "abasteci", "reembolso", "me mandou") foram parar direto nas regras. Eles só mostram que **muitos erros do modelo são de um tipo que o código consegue corrigir**. Não mostram quanto isso acerta em frases novas.

## Conclusões

1. **O modelo de 0,8 bilhão sozinho, sem treino, não serve:** erra cerca de metade.
2. **As instruções não são o principal problema:** com as mesmas, o de 7 bilhões foi bem. O tamanho (ou a falta de treino) pesa.
3. **Código ajuda,** mas ainda não se sabe quanto. Datas, valores em algarismos e palavras-chave são bons candidatos a ficar no código.
4. **Talvez parte do chat nem precise de IA.** Só frases escritas por outra pessoa respondem isso.
5. **Treinar o modelo para a tarefa** é uma etapa possível, como o dono previu. Não foi testado.

## Não foi feito

- Medir velocidade, memória e bateria **no celular**.
- Testar o modelo de ~270 milhões, o de 2 bilhões, o modo de raciocínio ou algum treino.
- Testar com frases reais do dono.

## Como repetir

Com o Ollama ligado, na raiz do projeto:

```powershell
node apps/ai/treino/primeiro/avaliar.mjs qwen3.5:0.8b prova2 --detalhes
```

Acrescente `--regras` para o modelo com regras, ou troque o nome do modelo por `sem-ia`.
