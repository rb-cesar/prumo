# Yuna (app)

O app novo, em Expo com NativeWind. Tem o acesso, a conversa, as tarefas, os milestones e as
automações (ADR 0025). A conversa mora na API (`apps/api/src/agent`), e a personagem em
`packages/yuna-character` (ADR 0027).

## Abrir no celular

1. Instale o **Expo Go** no celular.
2. No computador, na raiz do repositório: `pnpm install` e depois `pnpm yuna`.
3. Com o celular na mesma rede, leia o QR code com o Expo Go.
4. Cole a chave de acesso criada para este aparelho.

No Expo Go não há notificações.

## Instalar no celular (APK), com notificações

Precisa do Android SDK no computador e de um projeto no Firebase (grátis):

1. No Firebase, crie um app Android com o pacote `com.rbcesar.yuna` e baixe o
   `google-services.json` para `apps/yuna-mobile/` (fica fora do git).
2. Em **Configurações do projeto > Contas de serviço**, gere uma chave privada e guarde-a na API, em
   `apps/api`: `pnpm exec wrangler secret put FCM_SERVICE_ACCOUNT < chave.json`.
3. Em `apps/yuna-mobile`: `pnpm exec expo prebuild -p android` e, em `android/`,
   `./gradlew assembleRelease`. O APK sai em `android/app/build/outputs/apk/release/`.

O app fala com a API publicada. Para usar outra: `EXPO_PUBLIC_API_URL=https://... pnpm yuna`.
