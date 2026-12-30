# 0021 — Google Planilhas e Drive como Actions

- **Data:** 2026-12-24
- **Status:** aceito (o dono escolheu "só os arquivos que o Prumo criar")
- **Referências:** ADRs 0018 e 0020

## Decisão

- Só Actions: criar planilha, adicionar linha e criar arquivo de texto. Sem Trigger e sem consulta periódica.
- Permissão `drive.file`: o Prumo cria quantos arquivos quiser e só alcança os que criou. Ela basta para
  `spreadsheets.values.append`, e não é uma permissão sensível.
- É a mesma conexão Google da Agenda. O pedido leva `include_granted_scopes`, e quem só libera a permissão
  nova mantém o ponto de leitura das agendas.
- `GET /connections/google` ganhou `allowsFiles`. A lista de situações não mudou, para o app já instalado
  seguir funcionando.
- Os valores entram com `valueInputOption=RAW`: texto vindo de fora nunca vira fórmula.
- Sem migração. Para não repetir, o arquivo criado e a planilha que recebeu linha ganham uma marca do passo
  (`appProperties`) no próprio Drive.

## Limites

- Planilha criada fora do Prumo não aparece.
- "Adicionar linha" usa a planilha escolhida no formulário; não segue a que outro fluxo acabou de criar.
- A linha vai para a primeira aba. Data e hora entram como texto.
- Se a API cair entre a linha entrar e a marca ser gravada, tentar de novo repete a linha.
