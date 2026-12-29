import { createApp } from "./app";

createApp()
  .then(async (app) => {
    app.enableShutdownHooks();
    await app.listen(3000, "127.0.0.1");
  })
  .catch(() => {
    console.error("Falha ao iniciar a API. Confira a configuração e a porta.");
    process.exitCode = 1;
  });
