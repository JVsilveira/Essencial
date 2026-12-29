import { hash } from "./segredos";

export const simulacao = "Simulação sem validade jurídica";
export function assinarTeste(registro: object) {
  if (process.env.ESSENCIAL_ASSINATURA !== "simulacao") return;
  return simulacao + " · " + hash(JSON.stringify(registro));
}
