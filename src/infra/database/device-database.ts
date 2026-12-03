import { Capacitor } from "@capacitor/core";
import { NativeDatabase } from "./native-database";
import type { SqlDatabase } from "./sql-database";
import { WebDatabase } from "./web-database";

/** Abre o banco do aparelho: SQLite nativo no Android; no navegador, o sql.js com o banco no IndexedDB. */
export function openDeviceDatabase(): Promise<SqlDatabase> {
  return Capacitor.getPlatform() === "web" ? WebDatabase.open() : NativeDatabase.open();
}
