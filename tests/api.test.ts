import { test } from "node:test";
import assert from "node:assert/strict";
import { config } from "../apps/api/src/config";
import { createApp } from "../apps/api/src/app";

test("rejeita configuração inválida e separa bancos", () => {
  assert.throws(() => config(false, {}));
  assert.throws(() =>
    config(false, { ...process.env, CLINIC_TIMEZONE: "inválido" }),
  );
  assert.throws(() =>
    config(false, { ...process.env, POSTGRES_PASSWORD: "curta" }),
  );
  assert.notEqual(config(true).database.database, config().database.database);
  assert.notEqual(config(true).database.port, config().database.port);
});

test("consulta PostgreSQL de testes e protege erros", async (t) => {
  const app = await createApp(true);
  t.after(() => app.close());
  await app.listen(0, "127.0.0.1");
  const url = await app.getUrl();
  const response = await fetch(url + "/api/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    status: "ok",
    timezone: config(true).timezone,
  });
  const missing = await fetch(url + "/api/inexistente");
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), { message: "Rota inexistente." });
  const spec = await (await fetch(url + "/api/openapi.json")).json();
  assert.ok(spec.paths["/api/health"].get.responses["503"]);
});
