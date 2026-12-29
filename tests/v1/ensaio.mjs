import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { generateSync } from "otplib";
const { createApp } = require("../../apps/api/src/app");
const { config } = require("../../apps/api/src/config");
const { gerar, operacional } = require("../../apps/api/src/segredos");
const { provisionar } = require("../../apps/api/src/provisionar");
import { pathToFileURL } from "node:url";
const db = new Pool(config(true).database);
const marker = "PrivadoV1" + gerar().slice(0, 8);
const logs = [];
const site = "http://127.0.0.1:5173";
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: typeof name === "string" }).click();
async function fields(scope, data) {
  for (const [name, value] of Object.entries(data)) {
    const field = scope.locator('[name="' + name + '"]');
    if (await field.evaluate((n) => n.tagName === "SELECT"))
      await field.selectOption(value);
    else await field.fill(value);
  }
}
async function layout(page) {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "largura",
  );
}
async function prototype(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 850 },
    hasTouch: width === 390,
  });
  await page.goto(pathToFileURL(process.cwd() + "/prototipo/index.html").href);
  const click = (name) => button(page, name);
  await click(/Cadastrar Ana/);
  for (const day of [2, 3, 16, 30]) {
    if (day !== 2) await click(/Ir para/);
    await click("Confirmar presença");
    await click("Abrir prontuário");
    await click("Concluir atendimento");
    await layout(page);
    await click("Agenda");
    assert.equal(
      await page.locator("[aria-pressed=true]").getAttribute("data-dia"),
      String(day),
    );
  }
  await page.getByText("Três percursos concluídos").waitFor();
  await click("Gráfico");
  await click("Caixa");
  await click(/Registrar primeira/);
  await layout(page);
  console.log("Protótipo", width, "4 visitas");
  await page.close();
}
async function flow(browser, width) {
  const page = await browser.newPage({
    viewport: { width, height: 850 },
    hasTouch: width === 390,
  });
  page.setDefaultTimeout(4500);
  const panel = (name) => page.locator('section[aria-label="' + name + '"]');
  const crm = panel("Relacionamento"),
    agenda = panel("Agenda"),
    fin = panel("Financeiro"),
    chart = panel("Prontuário");
  const click = (name) => button(page, name);
  const post = async (route, body, status = 200) => {
    const res = await page.evaluate(
      async ([path, data]) => {
        const response = await fetch("/api/acesso/" + path, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Essencial": "1" },
          body: JSON.stringify(data),
        });
        return [response.status, await response.json()];
      },
      [route, body],
    );
    assert.equal(res[0], status, route);
    return res[1];
  };
  page.on("console", (m) => logs.push(m.text()));
  page.on("pageerror", (m) => logs.push(m.message));
  page.on("request", (r) => logs.push(r.url()));
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 400)
      console.log(r.status(), r.url().split("/").at(-1));
  });
  const suffix = gerar().slice(0, 8);
  const login = "ana" + suffix;
  const conn = await db.connect();
  const invite = await provisionar(conn, operacional(true).key, login, false);
  conn.release();
  const {
    rows: [actor],
  } = await db.query(
    "update contas set funcoes='{recepcao,profissional,financeiro,gestao}' where login=$1 returning id",
    [login],
  );
  const professional = actor.id;
  await db.query(
    "insert into habilitacoes values($1,'pilates'),($1,'acupuntura'),($1,'fisioterapia')",
    [professional],
  );
  await page.goto(site);
  await click("Ativar conta");
  await fields(page, {
    login,
    convite: invite.convite,
    senha: gerar(),
    codigo: generateSync({ secret: invite.segredo }),
  });
  await click("Ativar conta");
  await click("Já guardei");
  await page.keyboard.press("Tab");
  assert.ok(
    await page.evaluate(() => {
      const element = document.activeElement;
      return (
        element.matches(":focus-visible") &&
        getComputedStyle(element).outlineStyle !== "none"
      );
    }),
  );
  await layout(page);
  await button(crm, "Buscar");
  const name = "Ana " + suffix;
  const phone = "519" + String(parseInt(suffix, 16)).padStart(8, "0").slice(-8);
  const date = new Date().toLocaleDateString("sv-SE", {
    timeZone: "America/Sao_Paulo",
  });
  for (const n of [0, 1]) {
    await click("Novo contato");
    await fields(crm, {
      nome: name,
      telefone: phone.slice(0, -1) + n,
      origem: "Instagram",
      horario: "Noite",
      acao: "Enviar horários",
      retorno: date,
    });
    await button(crm, "Salvar");
    if (n) await click("Confirmar cadastros distintos");
    await click("Ver cadastro");
    await click("Converter em paciente");
    await fields(crm, { vinculo: professional + "/pilates" });
    await click("Converter");
    if (n) await click("Confirmar cadastros distintos");
    await click("Voltar à lista");
  }
  const people = (await post("crm/buscar", { busca: name })).lista;
  assert.equal(people.length, 2);
  const patient = people.find((p) =>
    p.final.endsWith(phone.slice(-4, -1) + "0"),
  ).id;
  const other = people.find((p) => p.id !== patient).id;
  console.log("Homônimos", width);
  for (const modalidade of ["acupuntura", "fisioterapia"]) {
    await post(
      "crm/converter",
      {
        alvo: patient,
        profissional: professional,
        modalidade,
        confirmacao: "",
      },
      403,
    );
    // O CRM rejeita um segundo vínculo. Prosseguir apenas na base de ensaio.
    await db.query("insert into vinculos values($1,$2,$3)", [
      professional,
      modalidade,
      patient,
    ]);
  }
  await button(crm, new RegExp(name + " · final .*0 · Paciente"));
  await click("Novo pedido");
  await fields(crm, { prazo: date });
  await button(crm, "Salvar");
  await click("Ver cadastro");
  await click("Confirmar identidade conferida");
  await click("Ver cadastro");
  await click("Caixa");
  await click("Abrir financeiro");
  await fin.getByText("Nova conta").click();
  await fields(fin.locator("[data-rota=caixa]"), { nome: login });
  await click("Criar conta");
  await click("Abrir financeiro");
  await fin.getByText("Nova contratação").click();
  const contract = fin.locator("[data-rota=contrato]");
  const account = await contract
    .locator("[name=caixa]")
    .evaluate(
      (s, label) => Array.from(s.options).find((o) => o.text === label).value,
      login,
    );
  await fields(contract, {
    paciente: patient,
    caixa: account,
    tipo: "pacote",
    fim: "2036-12-31",
    creditos: "8",
    valor: "800",
    parcelas: "2",
    politica: "999",
    falta: "sim",
  });
  await contract.locator("[value=pilates]").check();
  await click("Contratar");
  await click("Abrir financeiro");
  await fin
    .getByText(/8 de 8 sessões/)
    .first()
    .waitFor();
  await click("Rotina");
  const room = (
    await post("agenda/recurso", { tipo: "sala", nome: login, capacidade: "1" })
  ).id;
  const services = {};
  for (const modalidade of ["pilates", "acupuntura", "fisioterapia"]) {
    services[modalidade] = (
      await post("agenda/servico", {
        nome: login + modalidade,
        modalidade,
        duracao: "40",
        preparo: "10",
        capacidade: "1",
        equipamento: "",
      })
    ).id;
  }
  await click("Abrir agenda");
  const schedule = agenda.locator("form").filter({ hasText: "Ver prévia" });
  const start = new Date(Math.ceil((Date.now() + 18000) / 60000) * 60000);
  const time = start
    .toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })
    .slice(0, 5);
  async function reserve(modality, day, hour) {
    await fields(schedule, {
      servico: services[modality],
      profissional: professional,
      paciente: patient,
      sala: room,
    });
    await schedule.getByLabel("Data inicial").fill(day);
    await schedule.getByLabel("Horário").fill(hour);
    await click("Ver prévia");
    await click("Confirmar reservas");
    await agenda.getByText(/reserva\(s\) registrada/).waitFor();
  }
  await reserve("pilates", date, time);
  const conflict = await post("agenda/planejar", {
    paciente: other,
    profissional: professional,
    sala: room,
    servico: services.pilates,
    inicio: date,
    termino: date,
    dias: String(new Date(date).getUTCDay()),
    frequencia: "1",
    horario: time,
    excecoes: "",
    alvo: "",
    escopo: "",
    reposicao: "",
    confirmacao: "",
  });
  assert.ok(conflict.previa[0].conflitos.includes("Sem vagas"));
  console.log("Conflito", conflict.previa[0].conflitos);
  const future = width === 390 ? "2034-03-" : "2033-03-";
  await reserve("acupuntura", future + "01", "14:00");
  await reserve("fisioterapia", future + "02", "14:00");
  await reserve("fisioterapia", future + "03", "14:00");
  await reserve("fisioterapia", future + "04", "14:00");
  await button(agenda, "Hoje");
  await agenda
    .getByText(login + "pilates")
    .first()
    .waitFor();
  console.log("Aguardando falta");
  await page.waitForTimeout(Math.max(0, start.getTime() - Date.now() + 500));
  await button(agenda, "Hoje");
  await button(
    agenda.locator(".turma").filter({ hasText: login + "pilates" }),
    "Falta",
  );
  await agenda
    .locator(".turma")
    .getByLabel("Motivo administrativo")
    .fill("Ausência fictícia");
  await click("Registrar falta");
  await button(
    agenda.locator(".turma").filter({ hasText: login + "pilates" }),
    "Repor sessão",
  );
  await schedule.getByLabel("Data inicial").fill(future + "05");
  await schedule.getByLabel("Horário").fill("18:00");
  await click("Ver prévia");
  await click("Confirmar reservas");
  await agenda
    .locator("article")
    .filter({ hasText: name })
    .getByRole("button", { name: "Chegada", exact: true })
    .first()
    .click();
  await agenda.getByText(/chegada .*· Reposição/).waitFor();
  await fields(agenda, { data: future + "01", visao: "semana" });
  await click("Consultar agenda");
  for (let i = 0; i < 4; i++)
    await agenda
      .locator("article")
      .filter({ hasText: name })
      .getByRole("button", { name: "Chegada", exact: true })
      .first()
      .click();
  await layout(page);
  console.log("Falta, reposição e chegadas");
  await click("Listar pacientes vinculados");
  const open = () => button(chart, new RegExp(name + " · .*0$"));
  const { rows: visits } = await db.query(
    "select id from reservas where paciente=$1 and estado='chegada' order by lower(periodo)",
    [patient],
  );
  assert.equal(visits.length, 5);
  for (const [index, visit] of visits.entries()) {
    await open();
    const item = page.locator("#ficha-" + visit.id);
    await button(item, "Registrar atendimento");
    const form = item.locator("form").filter({ hasText: "Salvar rascunho" });
    if (index > 0 && index < 4) {
      if (index === 1)
        await fields(form, {
          "0.atividade": "Subir",
          "0.regiao": "Joelho",
          "0.unidade": "degraus",
          "0.inicial": "7",
          "0.meta": "3",
          "0.prazo": future + "30",
        });
      else
        await fields(form, {
          tipo: "reavaliacao",
          "0.valor": index === 2 ? "4" : "5",
        });
    }
    for (const field of await form
      .locator("textarea:visible,input:visible:not([readonly])")
      .all()) {
      const key = await field.getAttribute("name");
      if (key === "motivo" && index !== 3) continue;
      if (key === "plano" && index === 3) await field.fill("Plano revisto");
      else if (!(await field.inputValue()))
        await field.fill(
          key === "duracao"
            ? "40"
            : key === "proxima_avaliacao"
              ? future + "30"
              : marker,
        );
    }
    await button(form, "Salvar rascunho");
    await button(item, "Revisar versão salva");
    await button(item, "Assinar em simulação e concluir");
    await chart.getByText("Sessão concluída.").waitFor();
    console.log("Ficha", index);
  }
  await open();
  const first = page.locator("#ficha-" + visits[0].id);
  await button(first, "Adicionar adendo");
  await fields(first, { justificativa: "Complemento", complemento: marker });
  await click("Assinar adendo em simulação");
  await chart.getByText("Adendo registrado.").waitFor();
  await open();
  await chart
    .getByText(/Variação desde o início -2 · Desde a medida anterior 1/)
    .waitFor();
  await click("Gerar cópia dos registros concluídos");
  const copy = chart.locator("textarea[readonly]");
  await copy.waitFor();
  const exported = JSON.parse(await copy.inputValue());
  assert.equal(exported.paciente.id, patient);
  assert.equal(exported.sessoes.length, 5);
  assert.equal(
    exported.sessoes.flatMap((session) => session.adendos).length,
    1,
  );
  assert.ok((await copy.inputValue()).includes(marker));
  assert.equal(
    (
      await db.query(
        "select count(*) from conclusoes c join reservas r on r.id=c.reserva where r.paciente=$1",
        [patient],
      )
    ).rows[0].count,
    "5",
  );
  // O homônimo deixa de estar vinculado para o teste de troca de identificador.
  await db.query("delete from vinculos where paciente=$1", [other]);
  await post("prontuario/copia", { paciente: other }, 403);
  await button(crm, "Concluir pedido");
  await click("Ver cadastro");
  await crm.getByText(/Documento conferido · Concluído/).waitFor();
  await layout(page);
  await click("Caixa");
  await click("Atualizar");
  const financial = await post("financeiro/listar", {});
  const title = financial.titulos.find(
    (t) => t.paciente === patient && Number(t.parcela) === 1,
  );
  const payment = fin
    .locator("details")
    .filter({ hasText: name + " · Parcela 1" });
  await payment.locator("summary").click();
  await fields(payment, { valor: "200", meio: "Pix", referencia: login });
  let sent;
  await page.route(
    "**/financeiro/baixa",
    async (route) => {
      sent = route.request().postDataJSON();
      const response = await route.fetch();
      assert.equal(response.status(), 200);
      await route.abort();
    },
    { times: 1 },
  );
  await button(payment, "Registrar recebimento");
  await page.getByText(/Falha de comunicação/).waitFor();
  assert.equal(await payment.locator("[name=valor]").inputValue(), "200");
  await button(payment, "Registrar recebimento");
  await click("Abrir financeiro");
  const result = await post("financeiro/listar", {});
  assert.equal(
    result.movimentos.filter((m) => m.titulo === title.id).length,
    1,
  );
  assert.equal(
    Number(result.titulos.find((t) => t.id === title.id).aberto),
    20000,
  );
  assert.equal(
    Number(result.contratos.find((c) => c.paciente === patient).saldo),
    7,
  );
  await fin.getByText("Conciliação e fechamento").click();
  await fields(fin.locator("[data-rota=conferir]"), {
    caixa: account,
    valor: "200",
    fechar: "sim",
  });
  const rejected = page.waitForResponse((r) =>
    r.url().endsWith("/financeiro/conferir"),
  );
  await click("Registrar conferência");
  const failure = await rejected;
  console.log("Fechamento pela tela", failure.status());
  assert.equal(failure.status(), 403);
  const { valor, ...body } = failure.request().postDataJSON();
  assert.equal(valor, "20000");
  await post("financeiro/conferir", { ...body, informado: valor });
  await click("Atualizar");
  await fin
    .locator("article")
    .filter({ hasText: login })
    .getByText(/Fechado até/)
    .waitFor();
  await post("financeiro/baixa", sent);
  console.log("Baixa repetida, saldo 7, R$ 600 em aberto e fechamento");
  const current = await post("financeiro/listar", {});
  assert.equal(
    current.movimentos.filter((m) => m.titulo === title.id).length,
    1,
  );
  assert.equal(
    current.titulos
      .filter((t) => t.paciente === patient)
      .reduce((sum, t) => sum + Number(t.aberto), 0),
    60000,
  );
  await click("Rotina");
  await page.route("**/api/acesso/hoje", async (route) => {
    if (route.request().postDataJSON().bloco === "faltas")
      await route.fulfill({ status: 503 });
    else await route.continue();
  });
  await panel("Hoje").locator("[name=modalidade]").selectOption("pilates");
  await click("Aplicar filtros");
  await page.getByText("Indisponível.").waitFor();
  await page.unroute("**/api/acesso/hoje");
  await click("Tentar novamente");
  await page.getByText("Indisponível.").waitFor({ state: "hidden" });
  const local = await page.evaluate(async () => [
    localStorage.length,
    sessionStorage.length,
    (await indexedDB.databases()).length,
    (await caches.keys()).length,
    document.cookie,
  ]);
  assert.deepEqual(local, [0, 0, 0, 0, ""]);
  assert.ok(
    !(await page.context().cookies()).some((cookie) =>
      cookie.value.includes(marker),
    ),
  );
  assert.equal(
    (
      await db.query(
        "select count(*) from auditoria a where to_jsonb(a)::text like $1",
        ["%" + marker + "%"],
      )
    ).rows[0].count,
    "0",
  );
  await db.query(
    "update sessoes set criada=now()-interval '9 hours' where conta=$1",
    [professional],
  );
  await click("Listar pacientes vinculados");
  await page.locator("[name=login]").waitFor();
  assert.ok(!(await page.content()).includes(marker));
  assert.equal((await page.context().cookies()).length, 0);
  console.log("Expiração, armazenamento e auditoria", width);
  await page.close();
}
(async () => {
  const app = await createApp(true);
  await app.listen(3000, "127.0.0.1");
  const vite = await import("vite");
  const server = await vite.createServer({
    root: process.cwd() + "/apps/web",
    server: { host: "127.0.0.1", port: 5173, strictPort: true },
  });
  await server.listen();
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH,
    });
    for (const width of [390, 1280]) await prototype(browser, width);
    for (const width of [1280, 390]) await flow(browser, width);
    assert.ok(!logs.join("\n").includes(marker));
    console.log("Marcador ausente de console, erros e URLs");
  } finally {
    await browser?.close();
    await server.close();
    await app.close();
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
