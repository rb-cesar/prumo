/* O que o celular não traz e o app usa. Importado antes de tudo, pelo `index.ts`. */

import { getRandomValues, randomUUID } from "expo-crypto";

type Crypto = { randomUUID?: typeof randomUUID; getRandomValues?: typeof getRandomValues };

const target = globalThis as unknown as { crypto?: Crypto };
target.crypto ??= {};
target.crypto.randomUUID ??= randomUUID;
target.crypto.getRandomValues ??= getRandomValues;
