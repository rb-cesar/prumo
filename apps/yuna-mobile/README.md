# Yuna (app)

O app novo, em Expo com NativeWind. Tem o acesso, a conversa, as tarefas, os milestones e as
automações (ADR 0025). A conversa mora na API (`apps/api/src/agent`), e a personagem em
`packages/yuna-character` (ADR 0027).

## Abrir no celular

1. Instale o **Expo Go** no celular.
2. No computador, na raiz do repositório: `pnpm install` e depois `pnpm yuna`.
3. Com o celular na mesma rede, leia o QR code com o Expo Go.
4. Cole a chave de acesso criada para este aparelho.

O app fala com a API publicada. Para usar outra: `EXPO_PUBLIC_API_URL=https://... pnpm yuna`.
