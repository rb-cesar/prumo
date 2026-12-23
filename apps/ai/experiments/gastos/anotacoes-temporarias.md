# Anotações temporárias: o que falta nos dados de treino

> **Memória temporária.** Apagar depois da segunda rodada de treino. Não incluir em commit.

**Anotado em:** 2026-11-30, durante a primeira rodada.

## Pergunta do dono

Os dados de treino consideram trejeitos, gírias e frases mais grosseiras?

## Resposta

**Só um pouco. Frases grosseiras ou com palavrão ficaram de fora.** É uma falha dos dados de treino.

| O que entrou | Exemplos |
|---|---|
| Gírias de dinheiro | "conto", "pila" |
| Jeitos informais de dizer que gastou | "torrei", "deixei 30 na feira", "foram embora R$25" |
| Começos de fala | "ah, então", "olha", "ó", "anota aí" |
| Escrita relaxada | algumas frases sem acento, maiúscula ou ponto final |

| O que faltou | Exemplos |
|---|---|
| Palavrões e desabafos | "gastei 80 nessa porcaria", e versões mais pesadas |
| Outras gírias | "50 pau", "20 mango", "morri em 100" |
| Fala encurtada | "tô", "pro", "tipo", "né", "50 real" |
| Correções no meio da fala | "gastei 30, não, 40 no mercado" |
| Erros de transcrição do áudio | palavras trocadas por outras de som parecido |

Isso não quer dizer que o modelo vai errar todas essas frases: ele já conhecia português antes do treino. Mas
**ele não foi treinado para elas nesta tarefa**, e ainda não foi medido como se sai.

**O que se espera:** em um palavrão, ignorar o desabafo e registrar o gasto certo. Se for só desabafo, não
registrar nada.

## O combinado

A recomendação é **terminar o treino atual**: mudar o gerador não altera o que já está rodando. Depois da prova,
vem uma **segunda rodada** com o que faltou, e a primeira serve de comparação.

## Quem escreve o quê

O dono não costuma falar palavrão e se sente desconfortável em ditar um, mas **quer a IA treinada com isso**
(dito em 2026-11-30).

1. **Palavrões, desabafos e gírias:** o **assistente escreve** a lista para o **treino**
   (`treino/vocabulario.mjs` e `treino/gerar.mjs`). O dono não precisa ditar nada disso.
2. **20 a 30 frases do dono**, do jeito que ele realmente fala, **sem forçar palavrão nem gíria**, de
   preferência pelo mesmo áudio transcrito que usa. Ficam **só na prova** (campo `dono` de `frases.json`) e
   **nunca** entram no treino.

As frases grosseiras também precisam de uma prova própria, separada do treino. Se o assistente escrever as
duas, essa parte **não será independente**.

**Recebido do dono até agora:** nada.

## Cuidado ao fazer a segunda rodada

Não escolher o que acrescentar olhando os erros da prova: o resultado ficaria inflado.
