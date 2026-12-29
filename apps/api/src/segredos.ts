import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { promisify } from "node:util";
import { parseEnv } from "node:util";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const gerar = () => randomBytes(32).toString("hex");
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const arquivo = (test: boolean) =>
  resolve(__dirname, "../../..", test ? ".env.test.acesso" : ".env.acesso");
export function operacional(test: boolean) {
  const env = parseEnv(readFileSync(arquivo(test), "utf8"));
  if (
    !env.CHAVE ||
    !env.SENHA ||
    !/^[a-f0-9]{64}$/.test(env.CHAVE) ||
    !/^[a-f0-9]{64}$/.test(env.SENHA)
  )
    throw new Error("Configuração de acesso inválida.");
  return {
    database: {
      host: "127.0.0.1",
      port: test ? 55432 : 55431,
      database: test ? "essencial_test" : "essencial_local",
      connectionTimeoutMillis: 2000,
      query_timeout: 2000,
      user: "essencial_api",
      password: env.SENHA,
    },
    key: Buffer.from(env.CHAVE, "hex"),
  };
}
export function cifrar(key: Buffer, login: string, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(login));
  return Buffer.concat([
    iv,
    cipher.update(secret),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64");
}
export function abrir(key: Buffer, login: string, value: string) {
  const data = Buffer.from(value, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  cipher.setAAD(Buffer.from(login));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([
    cipher.update(data.subarray(12, -16)),
    cipher.final(),
  ]).toString();
}
export async function senha(value: string, stored?: string) {
  const salt = stored?.split(":")[0] ?? gerar();
  const bytes = (await promisify(scrypt)(value, salt, 64)) as Buffer;
  if (!stored) return salt + ":" + bytes.toString("hex");
  return timingSafeEqual(bytes, Buffer.from(stored.split(":")[1]!, "hex"));
}
