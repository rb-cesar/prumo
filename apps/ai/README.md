# IA do chat

É o `llama-server` do llama.cpp com o modelo treinado. A API do Prumo é a única que fala com ele (ADR 0011).

## No PC

Coloque o arquivo do modelo aqui com o nome `prumo.gguf` e rode, nesta pasta:

```bash
docker build -t prumo-ai .
docker run --rm -p 8080:8080 -e AI_API_KEY=uma-chave-qualquer prumo-ai
```

Sem Docker, o mesmo com o `llama-server` instalado:

```bash
llama-server --model prumo.gguf --port 8080 --ctx-size 4096 --api-key uma-chave-qualquer
```

Em `apps/api/.env`:

```
AI_URL=http://127.0.0.1:8080
AI_API_KEY=uma-chave-qualquer
```

Sem `AI_URL`, o chat usa só as regras. Com ela, a API tenta a IA e volta para as regras se ela falhar ou passar de
`AI_TIMEOUT_MS`.

## Pelo celular, com a API no Cloudflare

A IA continua no PC e só a API chega até ela, por um Cloudflare Tunnel ligado ao Worker pelo Workers VPC (em beta e
grátis hoje). Nada fica exposto na internet. Com o PC desligado ou dormindo, o chat usa as regras.

1. Ponha o `prumo.gguf` nesta pasta e deixe o `llama-server` no `PATH`.
2. Rode `ligar-ia.cmd`. O modelo roda no processador (a placa fica livre para o treino) e sai da memória depois de
   5 minutos parado; o pedido seguinte o carrega de novo. Para ligar junto com o Windows, ponha um atalho dele em
   `shell:startup`.
3. No Windows, em Energia, ligado na tomada: nunca suspender, e fechar a tampa não faz nada.
4. No painel do Cloudflare, crie um túnel e rode no PC o comando de instalação que ele mostra (pede administrador
   uma vez). Precisa do `cloudflared` 2025.7.0 ou mais novo e da saída UDP 7844.
5. Em Workers VPC, crie um serviço HTTP nesse túnel para `127.0.0.1`, porta `8080`.
6. Em `apps/api/wrangler.jsonc`, ligue o serviço ao Worker e publique:

```jsonc
"vpc_services": [{ "binding": "LLAMA", "service_id": "<id do serviço>" }],
```

## Painel de treino

Uma página local para lançar o treino no PC e acompanhar. Na raiz do projeto:

```bash
pnpm install
pnpm ai:painel
```

Abra `http://127.0.0.1:4310`. Só o próprio PC alcança o painel, e ele só roda os comandos fixos de
`painel/server/domain/pipeline.ts`.

A tela é um caminho de oito etapas, cada uma com uma explicação e um "Detalhes técnicos":

1. **Coletar:** traz do chat o que você mandou e o que confirmou; você corrige o gabarito.
2. **Separar:** o que é treino e o que é prova.
3. **Gerar variantes:** por código ou pelo `qwen2.5:7b` do Ollama, com conferência e amostra.
4. **Ensaio:** curto (10 passos) ou longo (200, para ver se a placa enche). Não salva o modelo.
5. **Treino:** frases geradas mais as suas, 2 épocas e as provas. Não troca o modelo em uso.
6. **Validação** e 7. **Prova e nota:** os números do último treino ao lado dos do modelo atual.
8. **Publicar:** só a explicação; juntar e converter ainda é à mão.

No ensaio e no treino, a caixa **Ensinar também a pesquisar, mudar e apagar (CRUD)** troca os dados e as
instruções, gera 12.000 frases em vez de 8.000 e passa também a prova dessas operações. O app ainda não usa essas
ações.

As suas frases são pessoais: ficam em `D:/ia/prumo-treino/frases`, fora do repositório. As de prova nunca entram no
treino, e o que for parecido demais com elas é descartado.

O treino usa até 7,2 GB da placa, ou o que estiver livre menos 0,5 GB, o que for menor (outro teto vai em
`PRUMO_TETO_VRAM`), e vigia a RAM livre, com mínimo de 4 GB. As provas deixam 1 GB da placa livre. Ao chegar num
dos limites, ele limpa a memória e repete o passo; se ainda não couber,
salva e pausa, sem perder o que fez. Como garantia a mais no Windows, no Painel de
Controle da NVIDIA, em "Gerenciar as configurações 3D", ponha "CUDA - Sysmem Fallback Policy" do `python.exe`
do ambiente de treino em "Prefer No Sysmem Fallback".

O treino completo salva a cada 200 ajustes (cerca de 20 minutos no ritmo normal). **Pausar** salva e para no
ajuste em andamento; **Continuar de onde parou** segue dali, também depois de fechar o painel. No terminal, o mesmo
é criar o arquivo `SAIDA.pausar` e rodar de novo com `--retomar`.

Cada run fica em `D:/ia/prumo-treino/runs/<data>-<tipo>`. Fechar o painel para o run. Juntar e converter o modelo
ainda é à mão (`doc/experiments/ia-local/gastos/treinado.md`).

Para trazer as frases, copie `.env.example` para `.env` e preencha `PRUMO_API_URL` e `PRUMO_API_CHAVE`
(a chave sai de `pnpm api:key create "Painel"`). A API precisa estar com a migração `0010`, que passa a guardar como você corrigiu
os cartões de **tarefa**; antes dela, só a correção dos gastos era guardada.
