# Histórico dos pedidos do chat, para o próximo treino

**Criado em 2026-11-30.** Decisão do dono do app: guardar os pedidos que ele faz à IA, para usá-los quando
quiser treinar de novo.

## O que fica guardado

Uma linha por frase enviada, na tabela `chat_requests` do banco do app:

| Campo | O que é |
|---|---|
| `phrase` | a frase enviada |
| `sent_on`, `envelope_names` | o dia e os envelopes que o motor recebeu |
| `engine` | `trained-model` ou `rules` |
| `reply` | o que o motor respondeu, depois de o app converter para o contrato, mesmo fora do formato |
| `failure` | o motivo, quando não saiu um plano |
| `outcome` | `confirmed` ou `cancelled`; vazio se o plano não foi concluído ou a frase não virou cartão |
| `reviewed_cards` | como cada cartão ficou: descrição, valor, envelope e se estava marcado |

- Os cartões de `reviewed_cards` estão **na mesma ordem** dos itens `createExpense` de `reply`: comparando os
  dois, aparece o que a pessoa corrigiu.
- O histórico fica **só no aparelho**. O app não o mostra, não o envia e não tem botão para apagar. Não há
  backup: desinstalar o app apaga tudo.
- Se a gravação no histórico falhar, o chat continua funcionando.
- A IA não recebe o histórico.

## Como ler

Com o celular no USB e uma APK de depuração, na raiz do projeto. Se o `adb` não estiver no `PATH`, o caminho
dele vai na variável `ADB`.

```powershell
node doc/experiments/ia-local/gastos/treino/ler-pedidos.mjs D:/ia/prumo-treino/pedidos/pedidos.json
```

O programa copia o banco do app para uma pasta temporária, extrai o histórico e **apaga a cópia**. Ele recusa um
destino dentro do projeto: são frases reais, e o repositório vai para o GitHub.

## Antes de usar no treino

1. **Separar uma parte para a prova.** Frase que serve para medir não entra no treino. Separar antes de olhar os
   erros.
2. **Revisar o gabarito.** O que a pessoa confirmou nem sempre é a resposta certa:
   - cartão desmarcado pode ter sido lido certo, e a pessoa só não quis gravar;
   - plano cancelado ou não concluído não diz o que estava certo;
   - um ajuste pode ser uma mudança de ideia, e não um erro da IA;
   - uma correção falada ("na verdade foi 54") hoje não vira cartão: fica como uma frase sem plano.
3. **Separar por motor.** Respostas do motor de regras não dizem nada sobre o modelo.
4. **Não copiar frases do histórico** para arquivos do repositório.

**Ainda não existe** o programa que transforma o histórico em dados de treino.
