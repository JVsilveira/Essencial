export function config(test = false, env = process.env) {
  const password = env.POSTGRES_PASSWORD;
  const timezone = fuso(env);
  if (!password || password.trim().length < 16)
    throw new Error("Configuração local inválida.");
  return {
    timezone,
    database: {
      host: "127.0.0.1",
      port: test ? 55432 : 55431,
      user: "essencial",
      password,
      database: test ? "essencial_test" : "essencial_local",
      connectionTimeoutMillis: 2000,
      query_timeout: 2000,
    },
  };
}
export function fuso(env = process.env) {
  const timezone = env.CLINIC_TIMEZONE;
  if (!timezone) {
    throw new Error("Configuração local inválida.");
  }
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: timezone });
  } catch {
    throw new Error("Fuso horário inválido.");
  }
  return timezone;
}
