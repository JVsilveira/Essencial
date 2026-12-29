const tela = document.querySelector('main')
const menu = document.querySelector('nav')
const perfil = document.querySelector('#perfil')
const fuso = document.querySelector('#fuso')
const turma = [3, 5, 10, 12, 17, 19, 24, 26]
const agenda = [
  {dia:2, hora:'09h', nome:'Avaliação de Fisioterapia', nota:'Objetivo individual e medida inicial', valor:7},
  {dia:3, hora:'18h', nome:'Pilates', nota:'Participação na turma e evolução individual'},
  {dia:16, hora:'14h', nome:'Acupuntura', nota:'Consulta individual e acompanhamento da dificuldade', valor:4},
  {dia:30, hora:'10h', nome:'Reavaliação de Fisioterapia', nota:'Revisão do objetivo e plano de seguimento', valor:5}
]
const registros = new Map()
const presencas = new Set()
const rascunhos = new Map()
let cadastro = false
let pago = false
let dia = 2
let visita = agenda[0]
let telaAtual = 'Contato'

function botao(texto, acao, classe = '') {
  return `<button class="${classe}" data-acao="${acao}">${texto}</button>`
}

function data(numero) {
  return String(numero).padStart(2,'0') + '/03'
}

function saldo() {
  return 8 - Number(registros.has(agenda[1]))
}

function contato() {
  return `<h1>Primeiro contato</h1>
    <section class="contato">
      <div class="linha"><span class="avatar">A</span><div><h2>Ana</h2><small>Contato pelo Instagram</small></div></div>
      <blockquote>“Gostaria de fazer Pilates às terças e quintas, às 18h. Tem vaga?”</blockquote>
      <dl><dt>Responsável pelo retorno</dt><dd>Recepção</dd>
      <dt>Primeira avaliação</dt><dd>02/03 às 09h</dd></dl>
      ${cadastro ? '<p>Cadastro confirmado · Avaliação marcada para 02/03 às 09h.</p>' :
        '<p>Nenhum cadastro correspondente na simulação.</p>'}
      ${cadastro ? botao('Abrir agenda','Agenda','principal') :
        botao('Cadastrar Ana e marcar avaliação','cadastrar','principal')}
    </section>`
}

function calendario() {
  const inicio = dia - (dia - 2) % 7
  const dias = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom']
  const semana = dias.map((nome,i) => {
    const numero = inicio + i
    if (numero > 31) return ''
    return `<button data-dia="${numero}" aria-pressed="${numero === dia}" class="${numero === dia ? 'ativo' : ''}">
      ${nome}<b>${numero}</b></button>`
  }).join('')
  const evento = agenda.find(item => item.dia === dia)
  const proximo = agenda.find(item => !registros.has(item))
  const turmaExtra = turma.includes(dia) && !evento
  return `<h1>Agenda</h1>
    <div class="linha"><h2>Março de 2026</h2>
      <span class="direita">Ana · ${saldo()} sessões de Pilates disponíveis</span>
    </div>
    <small id="relogio"></small>
    <div class="semana">${semana}</div>
    <div class="linha">
      <strong>${data(dia)}</strong>
      ${proximo ? botao('Ir para ' + proximo.nome + ' · ' + data(proximo.dia),'proximo','direita') :
        '<span class="estado">Três percursos concluídos</span>'}
    </div>
    ${evento ? horario(evento) : turmaExtra ?
      '<section>18h · Pilates em grupo · Reserva futura de Ana</section>' :
      '<section>Sem atendimentos nesta data.</section>'}
    <section>
      <h2>Turma de Pilates</h2>
      <p>Terças e quintas às 18h · Sala de Pilates · 3 de 4 vagas ocupadas</p>
      <div class="linha">${turma.map(d => botao(data(d),'dia'+d, d === dia ? 'ativo' : '')).join('')}</div>
    </section>
    <section class="percurso"><h2>Percurso de Ana</h2>
    ${agenda.map(item => `<p class="linha">${botao(data(item.dia)+' · '+item.nome,'dia'+item.dia)}
      <span>${registros.has(item) ? 'Concluído' : 'Agendado'}</span></p>`).join('')}</section>`
}

function horario(item) {
  const presente = presencas.has(item)
  const pronto = registros.has(item)
  const grupo = item === agenda[1]
  const estado = pronto ? 'Realizado' : presente ? 'Presente' : 'Agendado'
  return `<section class="horario">
    <div class="linha">
      <span class="hora">${item.hora}</span>
      <div><h2>${item.nome}</h2><small>Ana · Aline Silveira · ${grupo ? 'Turma' : 'Individual'}</small></div>
      <span class="estado direita">${estado}</span>
    </div>
    <p>${grupo ? 'Participantes · Ana, Bia e Lia' : 'Consultório'}</p>
    ${!presente ? botao('Confirmar presença','presenca','principal') :
      perfil.selectedIndex === 0 ? botao('Abrir prontuário','abrir','principal') :
      '<p>Presença registrada.</p>'}
  </section>`
}

function prontuario() {
  const registro = registros.get(visita)
  const medida = visita.valor !== undefined
  const formulario = `<form>
    ${medida ? '<label>Dificuldade de 0 a 10<input name="valor" type="number" min="0" max="10" required></label>' : ''}
    <label>Evolução individual<input name="nota" required pattern=".*\\S.*" maxlength="160"></label>
    <button class="principal">Concluir atendimento</button>
  </form>`
  return `<h1>Prontuário individual</h1>
    <section><h2>Ana · ${visita.nome}</h2>
    <p>${data(visita.dia)} · Aline Silveira</p>
    <p>Objetivo simulado · Subir escadas com menor dificuldade.</p>
    ${registro ? `<p class="estado">Atendimento concluído · Registro simulado</p>
      <p id="nota"></p>${medida ? 'Dificuldade registrada · '+registro.valor : ''}` :
      presencas.has(visita) ? formulario : 'Confirme a presença na agenda para registrar a evolução.'}
    </section>
    <div class="linha">${botao('Voltar à agenda','Agenda','principal')}${botao('Ver gráfico','Gráfico')}</div>`
}

function grafico() {
  const medidas = agenda.filter(item => registros.get(item)?.valor !== undefined)
  const linhas = medidas.map((item,i) => {
    const valor = registros.get(item).valor
    function diferenca(base) {
      const delta = valor - registros.get(base).valor
      return delta > 0 ? '+' + delta : delta
    }
    return `<tr><td>${data(item.dia)}</td><td>${valor}</td>
      <td>${i ? diferenca(medidas[0]) : '—'}</td><td>${i ? diferenca(medidas[i-1]) : '—'}</td></tr>`
  }).join('')
  return `<h1>Gráfico de Ana</h1><section>
    <h2>Dificuldade para subir escadas</h2>
    <p>Escala fictícia de 0 a 10 · Menor valor indica menor dificuldade.</p>
    ${linhas ? `<canvas width="600" height="240" aria-hidden="true"></canvas>
    <table><thead><tr><th>Data</th><th>Valor</th><th>Desde o início</th><th>Desde a anterior</th></tr></thead>
    <tbody>${linhas}</tbody></table>` : 'Sem medida registrada.'}
    </section>${botao('Voltar à agenda','Agenda','principal')}`
}

function desenhar() {
  const ctx = document.querySelector('canvas').getContext('2d')
  ctx.font = '20px Arial'
  ctx.fillStyle = '#154b49'
  for (const valor of [0,5,10]) {
    const y = 200 - valor * 16
    ctx.fillText(valor, 4, y + 6)
    ctx.fillStyle = '#cadaca'
    ctx.fillRect(40,y,550,1)
    ctx.fillStyle = '#154b49'
  }
  ctx.strokeStyle = '#154b49'
  ctx.lineWidth = 4
  ctx.beginPath()
  for (const item of agenda) {
    const valor = registros.get(item)?.valor
    if (valor === undefined) continue
    const x = 65 + (item.dia - 2) * 18
    const y = 200 - valor * 16
    ctx.lineTo(x,y)
    ctx.fillText(data(item.dia),x-25,230)
  }
  ctx.stroke()
  for (const item of agenda) {
    const valor = registros.get(item)?.valor
    if (valor === undefined) continue
    const x = 65 + (item.dia - 2) * 18
    const y = 200 - valor * 16
    ctx.beginPath()
    ctx.arc(x,y,8,0,Math.PI*2)
    ctx.fill()
    ctx.fillText(valor,x-6,y-16)
  }
}

function caixa() {
  const reais = centavos => (centavos / 100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
  return `<h1>Caixa</h1><section><h2>Ana · Pacote de Pilates</h2>
    <p>8 sessões · ${reais(80000)} em duas parcelas · ${saldo()} sessões disponíveis</p>
    <p>Entrada realizada · ${reais(pago ? 40000 : 0)}</p>
    <p>A receber · ${reais(pago ? 40000 : 80000)}</p>
    ${pago ? 'Primeira parcela recebida via Pix simulado.' : botao('Registrar primeira parcela via Pix','pagar','principal')}
    </section>${botao('Voltar à agenda','Agenda')}`
}

function mostrar(nome) {
  const telas = perfil.selectedIndex === 2 ? ['Caixa'] : ['Contato','Agenda']
  if (!perfil.selectedIndex) telas.push('Prontuário','Gráfico','Caixa')
  if (!telas.includes(nome)) nome = telas[0]
  telaAtual = nome
  menu.innerHTML = telas.map(t => botao(t,t,t === nome ? 'ativo' : '')).join('')
  const paginas = {Contato:contato, Agenda:calendario, Prontuário:prontuario, Gráfico:grafico, Caixa:caixa}
  tela.innerHTML = cadastro || nome === 'Contato' ? paginas[nome]() :
    '<h1>Cadastro pendente</h1>' + botao('Ir ao contato','Contato')
  atualizarRelogio()
  const form = tela.querySelector('form')
  if (form) {
    const dados = rascunhos.get(visita)
    form.nota.value = dados?.nota ?? visita.nota
    if (form.valor) form.valor.value = dados?.valor ?? visita.valor
    form.oninput = () => rascunhos.set(visita,{nota:form.nota.value, valor:form.valor?.value})
    form.onsubmit = evento => {
      evento.preventDefault()
      if (registros.has(visita)) return
      registros.set(visita,{nota:form.nota.value, valor:form.valor ? Number(form.valor.value) : undefined})
      rascunhos.delete(visita)
      mostrar('Prontuário')
    }
  }
  if (tela.querySelector('#nota')) tela.querySelector('#nota').textContent = registros.get(visita).nota
  if (tela.querySelector('canvas')) desenhar()
  const titulo = tela.querySelector('h1')
  titulo.tabIndex = -1
  titulo.focus({preventScroll:true})
  window.scrollTo(0,0)
}

document.addEventListener('click', evento => {
  const botao = evento.target.closest('button')
  if (!botao?.dataset.acao && !botao?.dataset.dia) return
  const acao = botao.dataset.acao
  if (botao.dataset.dia || acao.startsWith('dia') || acao === 'proximo') {
    dia = acao === 'proximo' ? agenda.find(item => !registros.has(item)).dia :
      Number(botao.dataset.dia || acao.slice(3))
    return mostrar('Agenda')
  }
  if (acao === 'cadastrar') cadastro = true
  if (acao === 'pagar') pago = true
  if (acao === 'presenca') presencas.add(agenda.find(item => item.dia === dia))
  if (acao === 'abrir') visita = agenda.find(item => item.dia === dia)
  mostrar(acao === 'abrir' ? 'Prontuário' : acao === 'cadastrar' ? 'Agenda' :
    acao === 'pagar' || acao === 'presenca' ? telaAtual : acao)
})
function atualizarRelogio() {
  const relogio = document.querySelector('#relogio')
  if (relogio) {
    const hora = new Intl.DateTimeFormat('pt-BR',{timeZone:fuso.value,timeStyle:'short'})
    relogio.textContent = 'Hora local ao abrir a agenda · ' + hora.format(new Date())
  }
}

fuso.onchange = atualizarRelogio
perfil.onchange = () => mostrar(cadastro ? 'Agenda' : 'Contato')
document.querySelector('#fim').onclick = () => location.reload()
perfil.selectedIndex = 0
mostrar('Contato')
