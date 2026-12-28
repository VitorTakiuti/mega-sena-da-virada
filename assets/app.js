"use strict";
/* Interface da Mega-Sena, sem bibliotecas nem servidor. / Mega-Sena interface: no libraries, no server. */

// Informações da próxima edição (atualizar à mão). A faixa some quando o concurso entra nos dados.
const PROXIMA = {
  concurso: 3100, nome: "Mega da Virada 2026",
  sorteio: "2027-01-01T11:00:00-03:00", limite: "2026-12-31T22:00:00-03:00",
  get textoSorteio() { return L("1º de janeiro de 2027, às 11h", "January 1, 2027, at 11 AM"); },
  get textoLimite() { return L("31 de dezembro, às 22h", "10 PM on December 31"); },
  get premio() { return L("R$ 1 bilhão", "R$1 billion"); },
};
const PRECO_SIMPLES = 6; // R$ por aposta de 6 dezenas

const main = document.getElementById("conteudo");
let status = null;
let volta = 0; // descarta respostas de telas já abandonadas

/* ---------- utilidades ---------- */
function h(tag, props, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "style") for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...filhos.flat(9).filter(f => f != null && f !== false));
  return e;
}
const dois = n => String(n).padStart(2, "0");
const num = (n, casas = 0) => n == null ? L("não informado", "not reported")
  : n.toLocaleString(local(), { minimumFractionDigits: casas, maximumFractionDigits: casas });
const solto = n => n.toLocaleString(local(), { maximumFractionDigits: 1 });
const reais = v => v == null ? L("não informado", "not reported") : v.toLocaleString(local(), { style: "currency", currency: "BRL" });
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
function data(iso, longa) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d, 12).toLocaleDateString(local(),
    longa ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : L(undefined, { day: "numeric", month: "short", year: "numeric" }));
}
function comb(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); }

const api = async (rota, parametros) => MOTOR(rota, parametros); // ver motor.js

/* ---------- peças ---------- */
function bolas(dezenas, classe = () => "") {
  return h("ul", { class: "bolas" }, dezenas.map(d => h("li", { class: "bola " + classe(d) }, dois(d))));
}
const giro = d => ({ "--giro": `${(d * 37) % 17 - 8}deg` });

/** Volante de 60 casas. casa(d) devolve {classe, estilo, pressionada}. Com aoClicar, as casas viram botões. */
function volante(casa, { aoClicar, aoPassar, mini, rotulo } = {}) {
  const v = h("div", { class: "volante" + (mini ? " mini" : ""), role: aoClicar ? "group" : "img", "aria-label": rotulo });
  for (let d = 1; d <= 60; d++) {
    const c = casa(d) || {};
    v.append(h(aoClicar ? "button" : "span", {
      class: "casa " + (c.classe || ""), style: c.estilo, "data-d": d,
      type: aoClicar && "button", "aria-pressed": aoClicar && String(!!c.pressionada), "aria-label": c.nome,
      onclick: aoClicar && (() => aoClicar(d)), onpointerenter: aoPassar && (() => aoPassar(d)),
      onfocus: aoPassar && (() => aoPassar(d)),
    }, dois(d)));
  }
  return v;
}
const volanteJogo = (dezenas, extra) => volante(
  d => dezenas.includes(d) ? { classe: "marcada", estilo: giro(d) } : null,
  { rotulo: L("Volante com as dezenas marcadas: ", "Bet slip with these numbers marked: ") + dezenas.map(dois).join(", "), ...extra });

const seloVirada = s => s.virada && h("span", { class: "selo" }, `Virada ${s.ano_virada ?? ""}`.trim());

function resumoSena(s) {
  const g = s.ganhadores.sena;
  if (g === 0) return s.acumulou === false ? L("Ninguém acertou as 6", "Nobody matched all 6") : L("Acumulou", "No winner, prize rolled over");
  if (g == null) return s.acumulou ? L("Acumulou", "No winner, prize rolled over") : L("Ganhadores não informados", "Winners not reported");
  return `${plural(g, L("aposta ganhadora", "winning bet"), L("apostas ganhadoras", "winning bets"))}, ${reais(s.rateio.sena)}${g > 1 ? L(" cada", " each") : ""}`;
}
const cabeca = (titulo, texto) => h("div", { class: "cabeca" }, h("h1", {}, titulo), texto && h("p", { class: "apoio" }, texto));
const vazio = (titulo, texto, ...acoes) => h("div", { class: "vazio" }, h("h2", {}, titulo), h("p", {}, texto), acoes);
const campo = (rotulo, controle) => h("label", { class: "campo" }, rotulo, controle);
const seletor = (opcoes, valor, aoMudar) => {
  const s = h("select", { onchange: e => aoMudar(e.target.value) }, opcoes.map(([v, t]) => h("option", { value: v }, t)));
  s.value = valor;
  return s;
};

/* ---------- início ---------- */
async function inicio() {
  const [ultimo, viradas] = await Promise.all([api("sorteios/ultimo"), api("viradas")]);
  const heroi = h("section", { class: "abertura", "aria-live": "polite" });

  async function ir(n, passo) {
    heroi.classList.add("carregando");
    try {
      for (let i = 0; i < 20; i++, n += passo) { // salta lacunas declaradas
        try { mostrar(await api("sorteios/" + n), passo); return; }
        catch (e) { if (e.http !== 404) throw e; }
      }
    } catch (e) { heroi.replaceChildren(vazio(L("Não foi possível abrir este concurso", "Could not open this draw"), e.message)); }
    finally { heroi.classList.remove("carregando"); }
  }
  function mostrar(s, passo) {
    const fim = s.concurso >= status.ultimo.concurso, comeco = s.concurso <= status.primeiro.concurso;
    const anterior = h("button", { class: "botao", type: "button", disabled: comeco, onclick: () => ir(s.concurso - 1, -1) }, L("Anterior", "Previous"));
    const proximo = h("button", { class: "botao", type: "button", disabled: fim, onclick: () => ir(s.concurso + 1, 1) }, L("Seguinte", "Next"));
    heroi.replaceChildren(h("div", { class: "abertura-grade" },
      h("div", {},
        h("h1", {}, fim ? L("Último resultado", "Latest result") : `${L("Concurso", "Draw")} ${s.concurso}`),
        h("p", { class: "apoio" }, fim && `${L("Concurso", "Draw")} ${s.concurso}, `, data(s.data, true), " ", seloVirada(s)),
        h("ol", { class: "sorteadas", "aria-label": L("Dezenas sorteadas", "Numbers drawn") }, s.dezenas.map(d => h("li", {}, dois(d)))),
        h("p", {}, resumoSena(s)),
        h("div", { class: "passos" }, anterior, proximo,
          !fim && h("button", { class: "botao", type: "button", onclick: () => ir(status.ultimo.concurso, -1) }, L("Voltar ao último", "Back to latest")))),
      volante(d => s.dezenas.includes(d) ? { classe: "saiu" } : null,
        { rotulo: L("Volante com as dezenas sorteadas em destaque", "Bet slip with the drawn numbers highlighted") })));
    if (passo) (passo < 0 ? (comeco ? proximo : anterior) : (fim ? anterior : proximo)).focus({ preventScroll: true });
  }
  mostrar(ultimo);

  return [heroi, faixaProxima(), h("section", {},
    h("h2", {}, L("Todas as Viradas do período", "Every New Year's draw in the period")),
    viradas.itens.length
      ? h("ol", { class: "edicoes" }, viradas.itens.map(s => h("li", {},
        h("span", { class: "ano" }, s.ano_virada),
        bolas(s.dezenas),
        h("div", {}, h("div", {}, resumoSena(s)),
          h("div", { class: "apoio" }, L(`Concurso ${s.concurso}, sorteado em ${data(s.data)}`, `Draw ${s.concurso}, held on ${data(s.data)}`))))))
      : h("p", { class: "apoio" }, L("Nenhuma Mega da Virada nos dados carregados.", "No New Year's draw in the loaded data.")))];
}

function faixaProxima() {
  if (status.ultimo.concurso >= PROXIMA.concurso) return null;
  const falta = new Date(PROXIMA.limite) - Date.now(), horas = Math.floor(falta / 36e5);
  const prazo = falta <= 0 ? L("As apostas individuais já encerraram.", "Individual bets are closed.")
    : L(`Apostas até ${PROXIMA.textoLimite} (Brasília). `, `Bets close at ${PROXIMA.textoLimite} (Brasília time). `) +
      (horas >= 48 ? L(`Faltam ${Math.floor(horas / 24)} dias.`, `${Math.floor(horas / 24)} days left.`)
        : horas >= 1 ? L(`Falta${horas > 1 ? "m" : ""} ${plural(horas, "hora", "horas")}.`, `${plural(horas, "hour", "hours")} left.`)
          : L("Falta menos de 1 hora.", "Less than 1 hour left."));
  return h("section", { class: "proxima" },
    h("div", {}, h("h2", {}, L(`${PROXIMA.nome}: prêmio estimado de ${PROXIMA.premio}`, `${PROXIMA.nome}: estimated prize of ${PROXIMA.premio}`)),
      h("p", {}, L(`Concurso ${PROXIMA.concurso}, sorteio em ${PROXIMA.textoSorteio}. ${prazo}`, `Draw ${PROXIMA.concurso}, to be held on ${PROXIMA.textoSorteio}. ${prazo}`))),
    h("a", { class: "botao", href: "#/palpites" }, L("Ver palpites", "See the picks")));
}

/* ---------- resultados ---------- */
const filtroR = { ano: "", virada: "", dezenas: "", ordem: "desc", pagina: 1 };
async function resultados() {
  const saida = h("div", { "aria-live": "polite" });
  let pedido = 0, espera;

  async function buscar() {
    const meu = ++pedido;
    saida.classList.add("carregando");
    try {
      const texto = filtroR.dezenas.trim();
      const pedida = { ...filtroR, dezenas: texto.split(/[^0-9]+/).filter(Boolean).map(Number).join(",") };
      // Na Virada, o ano é o da edição: a de 2025 foi sorteada em 01/01/2026.
      const porEdicao = filtroR.virada === "1" && filtroR.ano;
      const r = await api("sorteios", porEdicao ? { ...pedida, ano: "", pagina: 1, por_pagina: 200 } : pedida);
      if (porEdicao) {
        r.itens = r.itens.filter(s => String(s.ano_virada) === filtroR.ano);
        r.total = r.itens.length; r.paginas = 1;
      }
      if (meu === pedido) saida.replaceChildren(...tabela(r));
    } catch (e) {
      if (meu === pedido) saida.replaceChildren(vazio(L("Não deu para filtrar", "Could not filter"), e.message));
    } finally { if (meu === pedido) saida.classList.remove("carregando"); }
  }
  const muda = (k, v) => { filtroR[k] = v; filtroR.pagina = 1; return buscar(); };

  function tabela(r) {
    if (!r.total) return [vazio(L("Nenhum sorteio com esses filtros", "No draws match these filters"), filtroR.virada === "1" && filtroR.ano && !filtroR.dezenas.trim() ? L(`A Mega da Virada ${filtroR.ano} não está nos dados carregados.`, `The ${filtroR.ano} New Year's draw is not in the loaded data.`) : L("Mude ou limpe os filtros.", "Change or clear the filters."),
      h("button", { class: "botao", type: "button", onclick: () => { Object.assign(filtroR, { ano: "", virada: "", dezenas: "", pagina: 1 }); abrir(); } }, L("Limpar filtros", "Clear filters")))];
    const buscadas = filtroR.dezenas.split(/[^0-9]+/).filter(Boolean).map(Number);
    const passar = async p => { filtroR.pagina = p; await buscar(); saida.scrollIntoView({ block: "start" }); };
    return [
      h("table", { class: "lista" },
        h("caption", {}, plural(r.total, L("sorteio encontrado", "draw found"), L("sorteios encontrados", "draws found"))),
        h("thead", {}, h("tr", {}, L(["Concurso", "Data", "Dezenas", "Sena"], ["Draw", "Date", "Numbers", "Jackpot"]).map(t => h("th", { scope: "col" }, t)))),
        h("tbody", {}, r.itens.map(s => {
          const detalhe = h("tr", { class: "detalhe", id: "det-" + s.concurso, hidden: true }, h("td", { colspan: 4 }, detalhes(s)));
          const b = h("button", { class: "abre", type: "button", "aria-expanded": "false", "aria-controls": "det-" + s.concurso,
            title: L("Ver todos os prêmios", "See all prizes"),
            onclick: () => { detalhe.hidden = !detalhe.hidden; b.setAttribute("aria-expanded", String(!detalhe.hidden)); } }, s.concurso);
          return [h("tr", {}, h("td", {}, b), h("td", {}, data(s.data), " ", seloVirada(s)),
            h("td", { class: "larga" }, bolas(s.dezenas, d => buscadas.length && !buscadas.includes(d) ? "apagada" : "")),
            h("td", { class: "larga" }, resumoSena(s))), detalhe];
        }))),
      h("div", { class: "paginas" },
        h("button", { class: "botao leve", type: "button", disabled: r.pagina <= 1, onclick: () => passar(r.pagina - 1) }, L("Página anterior", "Previous page")),
        h("span", {}, L(`${r.pagina} de ${r.paginas}`, `${r.pagina} of ${r.paginas}`)),
        h("button", { class: "botao leve", type: "button", disabled: r.pagina >= r.paginas, onclick: () => passar(r.pagina + 1) }, L("Próxima página", "Next page")))];
  }
  await buscar();
  return [h("section", {}, cabeca(L("Resultados", "Results"), L("Clique no número do concurso para ver todos os prêmios.", "Click a draw number to see all prizes.")),
    h("div", { class: "filtros" },
      campo(L("Ano", "Year"), seletor([["", L("Todos", "All")], ...status.anos.map(a => [String(a), a])], filtroR.ano, v => muda("ano", v))),
      campo(L("Tipo", "Type"), seletor([["", L("Todos os sorteios", "All draws")], ["1", L("Só Mega da Virada", "New Year's draws only")], ["0", L("Sem a Virada", "Without New Year's")]], filtroR.virada, v => muda("virada", v))),
      campo(L("Ordem", "Order"), seletor([["desc", L("Mais recentes", "Newest first")], ["asc", L("Mais antigos", "Oldest first")]], filtroR.ordem, v => muda("ordem", v))),
      campo(L("Contém as dezenas", "Contains the numbers"), h("input", { type: "text", inputmode: "numeric", placeholder: L("Ex.: 05 10", "E.g. 05 10"), value: filtroR.dezenas,
        oninput: e => { clearTimeout(espera); const v = e.target.value; espera = setTimeout(() => muda("dezenas", v), 350); } }))),
    saida)];
}
function detalhes(s) {
  const faixa = (nome, k) => h("div", {}, h("dt", {}, nome), h("dd", {},
    s.ganhadores[k] === 0 ? L("Nenhum ganhador", "No winners")
      : s.ganhadores[k] == null ? L("não informado", "not reported")
        : `${plural(s.ganhadores[k], L("aposta", "bet"), L("apostas", "bets"))}, ${reais(s.rateio[k])}${s.ganhadores[k] > 1 ? L(" cada", " each") : ""}`));
  return h("dl", {}, faixa(L("Sena (6 acertos)", "Sena (6 matches)"), "sena"), faixa(L("Quina (5 acertos)", "Quina (5 matches)"), "quina"), faixa(L("Quadra (4 acertos)", "Quadra (4 matches)"), "quadra"),
    h("div", {}, h("dt", {}, L("Arrecadação total", "Total ticket sales")), h("dd", {}, reais(s.arrecadacao_total))),
    h("div", {}, h("dt", {}, L("Ordem em que saíram", "Order drawn")), h("dd", {}, s.ordem_sorteio ? s.ordem_sorteio.map(dois).join("  ") : L("não informado", "not reported"))));
}

/* ---------- números ---------- */
let recorte = "", medida = "frequencia";
async function numeros() {
  const saida = h("div", {});
  let pedido = 0;
  async function buscar() {
    const meu = ++pedido;
    saida.classList.add("carregando");
    try {
      const [k, v] = recorte.split("=");
      const e = await api("estatisticas", k ? { [k]: v } : {});
      if (meu === pedido) saida.replaceChildren(e.total_sorteios ? graficos(e) : vazio(L("Nenhum sorteio nesse período", "No draws in this period"), L("Escolha outro período.", "Choose another period.")));
    } catch (e) { if (meu === pedido) saida.replaceChildren(vazio(L("Não deu para calcular", "Could not calculate"), e.message)); }
    finally { if (meu === pedido) saida.classList.remove("carregando"); }
  }
  await buscar();
  return [h("section", {}, cabeca(L("Números", "Numbers"), L("Quanto cada dezena saiu, pintado no próprio volante. Isto descreve o passado e não indica o que vai sair.", "How often each number came up, painted on the bet slip. This describes the past and says nothing about what comes next.")),
    h("div", { class: "filtros" }, campo(L("Período", "Period"), seletor(
      [["", L("Todos os sorteios", "All draws")], ["ultimos=50", L("Últimos 50", "Last 50")], ["ultimos=100", L("Últimos 100", "Last 100")], ["virada=1", L("Só Mega da Virada", "New Year's draws only")],
        ...status.anos.map(a => ["ano=" + a, a])], recorte, v => { recorte = v; buscar(); }))),
    saida)];
}

function graficos(e) {
  const n = e.total_sorteios, mapa = h("div", {}), leitura = h("div", { class: "leitura", "aria-live": "polite" });
  let escolhida = [...e.dezenas].sort((a, b) => b.frequencia - a.frequencia || a.dezena - b.dezena)[0].dezena;

  function ler(d) {
    const x = e.dezenas[d - 1], dif = x.frequencia - e.frequencia_esperada;
    const atraso = x.atraso == null ? L("Não saiu neste período.", "Not drawn in this period.")
      : x.atraso === 0 ? L(`Saiu no sorteio mais recente do período (${x.ultimo_concurso}).`, `Came up in the most recent draw of the period (${x.ultimo_concurso}).`)
        : L(`Última vez no concurso ${x.ultimo_concurso}, há ${plural(x.atraso, "sorteio", "sorteios")}.`, `Last seen in draw ${x.ultimo_concurso}, ${plural(x.atraso, "draw", "draws")} ago.`);
    leitura.replaceChildren(h("span", { class: "grande" }, dois(d)),
      h("h2", {}, L(`Saiu ${plural(x.frequencia, "vez", "vezes")} em ${plural(n, "sorteio", "sorteios")}`, `Came up ${plural(x.frequencia, "time", "times")} in ${plural(n, "draw", "draws")}`)),
      h("p", {}, L(`${num(x.percentual, 1)}% dos sorteios. O acaso daria perto de ${solto(e.frequencia_esperada)} vezes, `
        + (Math.abs(dif) < .05 ? "exatamente isso." : `então ficou ${solto(Math.abs(dif))} ${dif > 0 ? "acima" : "abaixo"}.`),
      `${num(x.percentual, 1)}% of draws. Chance alone would give about ${solto(e.frequencia_esperada)}, `
        + (Math.abs(dif) < .05 ? "exactly this." : `so it is ${solto(Math.abs(dif))} ${dif > 0 ? "above" : "below"}.`))),
      h("p", {}, atraso));
  }
  function pintar(foco) {
    const val = x => medida === "atraso" ? (x.atraso ?? n) : x.frequencia;
    const vs = e.dezenas.map(val), min = Math.min(...vs), max = Math.max(...vs);
    mapa.replaceChildren(
      volante(d => {
        const t = max > min ? (vs[d - 1] - min) / (max - min) : 0;
        return { classe: "calor" + (t > .65 ? " forte" : ""), estilo: { "--t": t.toFixed(3) }, pressionada: d === escolhida,
          nome: L(`Dezena ${d}: ${medida === "atraso" ? `${vs[d - 1]} sorteios sem sair` : `saiu ${vs[d - 1]} vezes`}`, `Number ${d}: ${medida === "atraso" ? `${vs[d - 1]} draws since last seen` : `came up ${vs[d - 1]} times`}`) };
      }, { aoClicar: d => { escolhida = d; pintar(d); ler(d); }, aoPassar: ler, rotulo: L("Dezenas de 1 a 60", "Numbers 1 to 60") }),
      h("div", { class: "escala" }, h("span", {}, medida === "atraso" ? L(`${min} sorteios sem sair`, `${min} draws since last seen`) : plural(min, L("vez", "time"), L("vezes", "times"))), h("i", {}), h("span", {}, num(max))));
    mapa.firstChild.addEventListener("pointerleave", () => ler(escolhida));
    if (foco) mapa.querySelector(`[data-d="${foco}"]`).focus({ preventScroll: true });
  }
  const opcao = (k, t) => h("button", { type: "button", "aria-pressed": String(medida === k), onclick: ev => {
    medida = k; for (const b of ev.target.parentNode.children) b.setAttribute("aria-pressed", String(b === ev.target)); pintar();
  } }, t);
  pintar(); ler(escolhida);

  const total = comb(60, 6), ta = e.teste_aleatoriedade;
  const pares = e.pares_por_sorteio.map(p => ({ nome: plural(p.pares, L("par", "even"), L("pares", "even")), valor: p.sorteios, esperado: n * comb(30, p.pares) * comb(30, 6 - p.pares) / total }));
  const faixas = e.faixas.map(f => ({ nome: f.faixa.split("-").map(dois).join(L(" a ", " to ")), valor: f.frequencia, esperado: n }));
  const ordenadas = [...e.dezenas].sort((a, b) => b.frequencia - a.frequencia || a.dezena - b.dezena);

  return h("div", { class: "blocos" },
    h("div", { class: "alterna", role: "group", "aria-label": L("O que pintar no volante", "What to paint on the slip"), style: { "justify-self": "start" } },
      opcao("frequencia", L("Quantas vezes saiu", "Times drawn")), opcao("atraso", L("Há quanto tempo não sai", "Draws since last seen"))),
    h("div", { class: "dupla" }, mapa, leitura),
    h("div", { class: "aviso" }, h("h3", {}, ta ? (ta.compativel_com_acaso ? L("Nada fora do normal para um sorteio", "Nothing unusual for a lottery") : L("Diferenças maiores que o usual neste período", "Larger differences than usual in this period")) : L("Poucos sorteios para comparar", "Too few draws to compare")),
      h("p", {}, !ta ? L(`Com ${plural(n, "sorteio", "sorteios")}, algumas dezenas sempre aparecem mais só por acaso. Não dá para tirar conclusão daqui.`,
        `With ${plural(n, "draw", "draws")}, some numbers always show up more just by chance. No conclusion can be drawn from this.`)
        : ta.compativel_com_acaso ? L("As diferenças de frequência entre as dezenas são do tamanho que o puro acaso produz.",
          "The differences in frequency between numbers are the size that pure chance produces.")
          : L("As diferenças estão maiores que o usual para o acaso neste recorte. Isso ocorre em cerca de 1 a cada 20 recortes mesmo em sorteios justos e não permite prever o próximo.",
            "The differences are larger than chance usually gives for this selection. That happens in about 1 in 20 selections even in fair draws, and it does not help predict the next one."))),
    h("div", { class: "metades" },
      barras(L("Pares em cada sorteio", "Even numbers per draw"), L("Quantos sorteios tiveram 0, 1, 2… dezenas pares.", "How many draws had 0, 1, 2… even numbers."), pares),
      barras(L("Dezenas por faixa", "Numbers by range"), L("Quantas dezenas sorteadas vieram de cada linha do volante.", "How many drawn numbers came from each group of ten."), faixas),
      h("div", {}, h("h2", {}, L("Duplas que mais saíram juntas", "Pairs drawn together most often")),
        h("ul", { class: "duplas" }, e.duplas_mais_frequentes.slice(0, 6).map(d => h("li", {}, bolas(d.dezenas), plural(d.frequencia, L("vez", "time"), L("vezes", "times")))))),
      e.soma && h("div", {}, h("h2", {}, L("Soma das seis dezenas", "Sum of the six numbers")),
        h("p", { style: { "margin-top": "1rem" } }, L(`Em média ${num(e.soma.media, 0)}. A menor soma do período foi ${e.soma.minima} e a maior, ${e.soma.maxima}. Pelo acaso, a média esperada é 183.`, `${num(e.soma.media, 0)} on average. The lowest sum in the period was ${e.soma.minima} and the highest ${e.soma.maxima}. By chance, the expected average is 183.`)))),
    h("details", {}, h("summary", {}, L("Ver as 60 dezenas em tabela", "See all 60 numbers in a table")),
      h("table", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, L("Dezena", "Number")), L(["Vezes", "% dos sorteios", "Sorteios sem sair"], ["Times", "% of draws", "Draws since last seen"]).map(t => h("th", { scope: "col", class: "num" }, t)))),
        h("tbody", {}, ordenadas.map(x => h("tr", {}, h("td", {}, dois(x.dezena)), h("td", { class: "num" }, num(x.frequencia)),
          h("td", { class: "num" }, num(x.percentual, 1)), h("td", { class: "num" }, x.atraso == null ? L("não saiu", "not drawn") : num(x.atraso))))))));
}
function barras(titulo, texto, linhas) {
  const max = Math.max(...linhas.flatMap(l => [l.valor, l.esperado])) || 1;
  return h("div", {}, h("h2", {}, titulo), h("p", { class: "apoio" }, texto),
    h("div", { class: "barras" }, linhas.map(l => [h("span", {}, l.nome),
      h("div", { class: "trilho", title: L(`${l.nome}: ${num(l.valor)}. Esperado pelo acaso: ${num(l.esperado, 1)}`, `${l.nome}: ${num(l.valor)}. Expected by chance: ${num(l.esperado, 1)}`) },
        h("b", { style: { width: 100 * l.valor / max + "%" } }), h("i", { style: { left: 100 * l.esperado / max + "%" } })),
      h("span", { class: "num" }, num(l.valor))])),
    h("div", { class: "chave" }, h("span", {}, h("b", {}), L("aconteceu", "actual")), h("span", {}, h("i", {}), L("esperado pelo acaso", "expected by chance"))));
}

/* ---------- palpites ---------- */
async function palpites() {
  const p = (await api("palpites"))[idioma];
  const aviso = h("div", { class: "aviso" }, h("h3", {}, L("Palpite não é previsão", "A pick is not a prediction")), h("p", {}, avisoSorte()));
  const v = p.validacao;
  return [h("section", {}, cabeca(L(`Palpites para a ${PROXIMA.nome}`, `Picks for the ${PROXIMA.nome}`), p.resumo), aviso,
    h("ol", { class: "palpites" }, p.palpites.map(x => h("li", {},
      h("div", {}, h("h2", {}, x.titulo), bolas(x.dezenas, () => "caneta"), h("p", {}, x.justificativa),
        h("p", { class: "apoio" }, L(`Chance de sena: 1 em ${num(Math.round(comb(60, 6) / comb(x.dezenas.length, 6)))}. Custa ${reais(comb(x.dezenas.length, 6) * PRECO_SIMPLES)}.`, `Jackpot odds: 1 in ${num(Math.round(comb(60, 6) / comb(x.dezenas.length, 6)))}. Costs ${reais(comb(x.dezenas.length, 6) * PRECO_SIMPLES)}.`)),
        h("div", { class: "acoes" }, h("a", { class: "botao", href: "#/jogo?d=" + x.dezenas.join("-") }, L("Conferir no passado", "Check past draws")), copiar(x.dezenas))),
      volanteJogo(x.dezenas, { mini: true }))))),
  h("section", { class: "metades" },
    h("div", { class: "pilha" }, h("h2", {}, L("Como foram feitos", "How they were made")), h("p", {}, p.metodologia),
      h("p", { class: "apoio" }, L(`Com dados até o concurso ${p.dados_ate_concurso}.`, `Data up to draw ${p.dados_ate_concurso}.`))),
    v && h("div", { class: "pilha" }, h("h2", {}, v.melhor_que_acaso === true ? L("Resultado do teste no passado", "Backtest result") : v.melhor_que_acaso === false ? L("No teste, não superou o acaso", "In testing, it did not beat chance") : L("Teste no passado", "Backtest")),
      v.descricao && h("p", {}, v.descricao),
      typeof v.media_acertos_modelo === "number" && typeof v.media_acertos_acaso === "number" && h("dl", { class: "placar" },
        h("div", {}, h("dt", {}, L("acertos por jogo, palpites", "matches per bet, picks")), h("dd", {}, num(v.media_acertos_modelo, 2))),
        h("div", {}, h("dt", {}, L("acertos por jogo, acaso", "matches per bet, chance")), h("dd", {}, num(v.media_acertos_acaso, 2))))))];
}
function copiar(dezenas) {
  return h("button", { class: "botao leve", type: "button", onclick: async ev => {
    const b = ev.currentTarget, texto = dezenas.map(dois).join(" ");
    try { await navigator.clipboard.writeText(texto); b.textContent = L("Números copiados", "Numbers copied"); }
    catch { b.textContent = L("Não foi possível copiar", "Could not copy"); }
    setTimeout(() => { b.textContent = L("Copiar números", "Copy numbers"); }, 2000);
  } }, L("Copiar números", "Copy numbers"));
}

/* ---------- meu jogo ---------- */
const guardado = {
  ler() { try { return validas(JSON.parse(localStorage.getItem("jogo")) || []); } catch { return []; } },
  gravar(v) { try { localStorage.setItem("jogo", JSON.stringify(v)); } catch { /* sem armazenamento, segue sem guardar */ } },
};
const validas = l => [...new Set(l.map(Number))].filter(d => Number.isInteger(d) && d >= 1 && d <= 60).slice(0, 20);
async function jogo(parametros) {
  let marcadas = parametros.get("d") ? validas(parametros.get("d").split("-")) : guardado.ler();
  const papel = h("div", {}), lado = h("div", { class: "pilha", "aria-live": "polite" });
  let pedido = 0;

  function mudar(nova, foco) {
    marcadas = nova; guardado.gravar(marcadas); desenhar(foco); conferir();
  }
  function desenhar(foco) {
    papel.replaceChildren(volante(d => marcadas.includes(d) ? { classe: "marcada", estilo: giro(d), pressionada: true } : {}, {
      rotulo: L("Volante: clique para marcar", "Bet slip: click to mark"),
      aoClicar: d => {
        if (marcadas.includes(d)) mudar(marcadas.filter(x => x !== d), d);
        else if (marcadas.length < 20) mudar([...marcadas, d], d);
      } }),
    h("div", { class: "acoes" },
      h("button", { class: "botao", type: "button", onclick: () => {
        const r = new Set(); while (r.size < 6) r.add(1 + Math.floor(Math.random() * 60)); mudar([...r]);
      } }, L("Sortear 6 dezenas", "Pick 6 at random")),
      h("button", { class: "botao leve", type: "button", disabled: !marcadas.length, onclick: () => mudar([]) }, L("Limpar", "Clear")),
      marcadas.length >= 6 && copiar([...marcadas].sort((a, b) => a - b))));
    if (foco) papel.querySelector(`[data-d="${foco}"]`).focus({ preventScroll: true });
  }
  async function conferir() {
    const meu = ++pedido, q = marcadas.length;
    if (q < 6) {
      lado.replaceChildren(h("h2", {}, q ? L(`Falta${q < 5 ? "m" : ""} ${6 - q} para completar`, `${6 - q} more to go`) : L("Marque de 6 a 20 dezenas", "Mark 6 to 20 numbers")),
        h("p", {}, L("Com 6 dezenas marcadas, você vê como esse jogo teria ido em cada sorteio passado.", "With 6 numbers marked, you can see how this bet would have done in every past draw.")));
      return;
    }
    lado.classList.add("carregando");
    try {
      const r = await api("conferir", { dezenas: marcadas.join(",") });
      if (meu !== pedido) return;
      const c = r.contagem;
      // replaceChildren escreveria "false" na tela; por isso o filtro.
      lado.replaceChildren(...[
        h("h2", {}, r.premiados.length ? L(`Teria sido premiado em ${plural(r.premiados.length, "sorteio", "sorteios")}`, `It would have won a prize in ${plural(r.premiados.length, "draw", "draws")}`) : L("Não teria sido premiado nenhuma vez", "It would never have won a prize")),
        h("p", { class: "apoio" }, L(`Conferido em ${plural(r.sorteios_conferidos, "sorteio", "sorteios")}.`, `Checked against ${plural(r.sorteios_conferidos, "draw", "draws")}.`)),
        h("dl", { class: "placar" }, [["senas", c.sena], ["quinas", c.quina], ["quadras", c.quadra]].map(([t, v]) => h("div", {}, h("dt", {}, t), h("dd", {}, num(v))))),
        r.premiados.length > 0 && h("details", { open: r.premiados.length <= 5 }, h("summary", {}, L("Ver os sorteios premiados", "See the winning draws")),
          h("ul", { class: "duplas" }, r.premiados.map(s => h("li", { style: { "flex-wrap": "wrap" } },
            bolas(s.dezenas, d => r.dezenas.includes(d) ? "" : "apagada"),
            h("span", {}, L(`${s.acertos} acertos no ${s.concurso}, ${data(s.data)}`, `${s.acertos} matches in draw ${s.concurso}, ${data(s.data)}`)))))),
        h("p", {}, L(`${plural(q, "dezena", "dezenas")}: ${reais(comb(q, 6) * PRECO_SIMPLES)} por aposta, chance de sena de 1 em ${num(r.probabilidade_sena.um_em)}.`, `${plural(q, "number", "numbers")}: ${reais(comb(q, 6) * PRECO_SIMPLES)} per bet, jackpot odds of 1 in ${num(r.probabilidade_sena.um_em)}.`)),
        h("div", { class: "aviso" }, h("p", {}, L("Ter ido bem ou mal no passado não muda a chance no próximo sorteio.", "Doing well or badly in the past does not change the odds in the next draw."))),
      ].filter(Boolean));
    } catch (e) { if (meu === pedido) lado.replaceChildren(vazio(L("Não deu para conferir", "Could not check"), e.message)); }
    finally { if (meu === pedido) lado.classList.remove("carregando"); }
  }
  desenhar(); await conferir();
  return [h("section", {}, cabeca(L("Meu jogo", "My bet"), L("Marque suas dezenas no volante e veja como elas teriam ido até hoje.", "Mark your numbers on the slip and see how they would have done so far.")),
    h("div", { class: "dupla" }, papel, lado))];
}

/* ---------- dados ---------- */
async function dados() {
  const lista = (t, l) => l.length > 0 && h("div", {}, h("h2", {}, t), h("ul", {}, l.map(x => h("li", {}, x))));
  const s = status, m = s[idioma];
  return [h("section", {}, cabeca(L("Dados", "Data"), L(
    `${plural(s.total_sorteios, "sorteio", "sorteios")}, do concurso ${s.primeiro.concurso} (${data(s.primeiro.data)}) ao ${s.ultimo.concurso} (${data(s.ultimo.data)}), incluindo ${plural(s.total_viradas, "Mega da Virada", "Megas da Virada")}.`,
    `${plural(s.total_sorteios, "draw", "draws")}, from draw ${s.primeiro.concurso} (${data(s.primeiro.data)}) to ${s.ultimo.concurso} (${data(s.ultimo.data)}), including ${plural(s.total_viradas, "New Year's draw", "New Year's draws")}.`)),
  h("div", { class: "blocos" },
    lista(L("Fontes", "Sources"), m.fontes.map(f => h("a", { href: f.url, target: "_blank", rel: "noopener" }, f.nome))),
    lista(L("Observações da validação", "Validation notes"), m.observacoes),
    h("p", { class: "apoio" }, L("Dados validados em ", "Data validated on ") + new Date(s.gerado_em).toLocaleString(local(), { dateStyle: "long", timeStyle: "short" }) + ".")))];
}

/* ---------- navegação ---------- */
const avisoSorte = () => L(
  "Cada sorteio da Mega-Sena é aleatório e independente dos anteriores. Nenhuma análise aumenta a chance de acerto: um jogo de 6 dezenas tem sempre 1 chance em 50.063.860 de fazer a sena.",
  "Every Mega-Sena draw is random and independent of the ones before it. No analysis improves your odds: a 6-number bet always has a 1 in 50,063,860 chance of hitting the jackpot.");
const TELAS = {
  "": [() => L("Início", "Home"), inicio], resultados: [() => L("Resultados", "Results"), resultados],
  numeros: [() => L("Números", "Numbers"), numeros], palpites: [() => L("Palpites", "Picks"), palpites],
  jogo: [() => L("Meu jogo", "My bet"), jogo], dados: [() => L("Dados", "Data"), dados] };

function traduzirMoldura() {
  document.documentElement.lang = local();
  document.querySelector(".pular").textContent = L("Ir para o conteúdo", "Skip to content");
  document.querySelector("nav").setAttribute("aria-label", L("Principal", "Main"));
  for (const a of document.querySelectorAll("nav a")) a.textContent = TELAS[a.getAttribute("href").slice(2)][0]();
  for (const b of document.querySelectorAll("[data-idioma]")) b.setAttribute("aria-pressed", String(b.dataset.idioma === idioma));
  document.getElementById("rodape").replaceChildren(h("p", {}, avisoSorte()));
}

async function abrir(evento) {
  const minha = ++volta;
  const [caminho, consulta] = location.hash.replace(/^#\/?/, "").split("?");
  const nome = TELAS[caminho] ? caminho : "";
  const [titulo, tela] = TELAS[nome];
  traduzirMoldura();
  document.title = `${titulo()} | Mega-Sena`;
  for (const a of document.querySelectorAll("nav a")) {
    const atual = a.getAttribute("href") === "#/" + nome;
    atual ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
    if (atual) a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.clientWidth / 2;
  }
  main.classList.add("carregando");
  let partes;
  try {
    status = await api("status");
    partes = await tela(new URLSearchParams(consulta));
  } catch (e) {
    partes = [h("section", {}, vazio(L("Algo falhou ao abrir esta tela", "Something went wrong opening this page"), e.message,
      h("button", { class: "botao", type: "button", onclick: () => abrir() }, L("Tentar de novo", "Try again"))))];
  }
  if (minha !== volta) return;
  main.replaceChildren(...partes.filter(Boolean));
  main.classList.remove("carregando");
  if (evento?.type === "hashchange") { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
for (const b of document.querySelectorAll("[data-idioma]")) b.addEventListener("click", () => {
  idioma = b.dataset.idioma;
  try { localStorage.setItem("idioma", idioma); } catch { /* sem armazenamento */ }
  abrir();
});
document.querySelector(".pular").addEventListener("click", e => { e.preventDefault(); main.focus(); });
addEventListener("hashchange", abrir);
abrir();
