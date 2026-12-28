"use strict";
/* Consultas aos sorteios, no próprio navegador / Draw queries, all in the browser.
   Os dados vêm de assets/dados.js, gerado por tools/gerar_site.py. */
const MOTOR = (() => {
  const { sorteios, meta, palpites } = window.DADOS;
  const arred = (x, casas) => Number(x.toFixed(casas));
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
  const probabilidade = n => ({ um_em: Math.round(C(60, 6) / C(n, 6)) });
  const erro = (pt, en, http = 400) => Object.assign(new Error(L(pt, en)), { http });

  function dezenas(texto, min, max) {
    const l = texto.split(",").map(Number);
    if (l.length < min || l.length > max) throw erro(`Informe de ${min} a ${max} dezenas.`, `Enter ${min} to ${max} numbers.`);
    if (l.some(d => !Number.isInteger(d) || d < 1 || d > 60)) throw erro("As dezenas precisam estar entre 1 e 60.", "Numbers must be between 1 and 60.");
    if (new Set(l).size !== l.length) throw erro("Há dezenas repetidas.", "Some numbers are repeated.");
    return l;
  }
  const filtrar = p => sorteios.filter(s => (!p.ano || s.data.startsWith(p.ano + "-")) && (!p.virada || s.virada === (p.virada === "1")));

  /** P(X >= x) da qui-quadrado com 59 graus de liberdade, pela série da gama incompleta. */
  function pQui2(x) {
    if (x <= 0) return 1;
    const a = 29.5, z = x / 2;
    let lgama = Math.log(Math.PI) / 2;            // lgama(1/2), depois sobe até lgama(29,5)
    for (let k = .5; k < a; k++) lgama += Math.log(k);
    let termo = 1 / a, soma = termo;
    for (let k = a + 1; termo > soma * 1e-15; k++) { termo *= z / k; soma += termo; }
    return Math.min(1, Math.max(0, 1 - soma * Math.exp(-z + a * Math.log(z) - lgama)));
  }

  function estatisticas(itens) {
    const n = itens.length, freq = Array(61).fill(0), ultimo = {}, pares = Array(7).fill(0), duplas = new Map();
    itens.forEach((s, i) => {
      pares[s.dezenas.filter(d => d % 2 === 0).length]++;
      s.dezenas.forEach((a, j) => {
        freq[a]++; ultimo[a] = i;
        for (const b of s.dezenas.slice(j + 1)) duplas.set(a * 100 + b, (duplas.get(a * 100 + b) || 0) + 1);
      });
    });
    const sessenta = Array.from({ length: 60 }, (_, i) => i + 1);
    const somas = itens.map(s => s.dezenas.reduce((a, b) => a + b, 0));
    let teste = null;
    if (n >= 100) {
      // As 6 dezenas saem sem reposição; o fator 59/60 corrige a variância.
      const qui = sessenta.reduce((t, d) => t + (freq[d] - n / 10) ** 2, 0) / (n * .09) * 59 / 60, p = pQui2(qui);
      teste = { qui_quadrado: arred(qui, 2), p_valor: arred(p, 4), compativel_com_acaso: p >= .05 };
    }
    return {
      total_sorteios: n, frequencia_esperada: n / 10,
      dezenas: sessenta.map(d => ({ dezena: d, frequencia: freq[d], percentual: n ? arred(100 * freq[d] / n, 2) : 0,
        atraso: d in ultimo ? n - 1 - ultimo[d] : null, ultimo_concurso: d in ultimo ? itens[ultimo[d]].concurso : null })),
      pares_por_sorteio: pares.map((q, k) => ({ pares: k, sorteios: q })),
      faixas: [1, 11, 21, 31, 41, 51].map(a => ({ faixa: `${a}-${a + 9}`, frequencia: freq.slice(a, a + 10).reduce((x, y) => x + y, 0) })),
      soma: n ? { media: arred(somas.reduce((a, b) => a + b, 0) / n, 2), minima: Math.min(...somas), maxima: Math.max(...somas) } : null,
      duplas_mais_frequentes: [...duplas].sort((x, y) => y[1] - x[1] || x[0] - y[0]).slice(0, 10)
        .map(([k, v]) => ({ dezenas: [Math.floor(k / 100), k % 100], frequencia: v })),
      teste_aleatoriedade: teste,
    };
  }

  const rotas = {
    status: () => ({ total_sorteios: sorteios.length, primeiro: sorteios[0], ultimo: sorteios.at(-1),
      anos: [...new Set(sorteios.map(s => +s.data.slice(0, 4)))].reverse(),
      total_viradas: sorteios.filter(s => s.virada).length, ...meta }),
    palpites: () => palpites,
    viradas: () => ({ itens: sorteios.filter(s => s.virada).reverse() }),
    sorteios(p) {
      const jogo = p.dezenas ? dezenas(p.dezenas, 1, 6) : [];
      const itens = filtrar(p).filter(s => jogo.every(d => s.dezenas.includes(d)));
      if (p.ordem !== "asc") itens.reverse();
      const pagina = p.pagina || 1, por = p.por_pagina || 20;
      return { itens: itens.slice((pagina - 1) * por, pagina * por), total: itens.length, pagina, paginas: Math.ceil(itens.length / por) };
    },
    estatisticas(p) { const l = filtrar(p); return estatisticas(p.ultimos ? l.slice(-p.ultimos) : l); },
    conferir(p) {
      const jogo = dezenas(p.dezenas, 6, 20).sort((a, b) => a - b), contagem = { sena: 0, quina: 0, quadra: 0 }, premiados = [];
      for (const s of [...sorteios].reverse()) {
        const acertos = s.dezenas.filter(d => jogo.includes(d)).length;
        if (acertos >= 4) { contagem[{ 4: "quadra", 5: "quina", 6: "sena" }[acertos]]++; premiados.push({ ...s, acertos }); }
      }
      return { dezenas: jogo, sorteios_conferidos: sorteios.length, contagem, premiados, probabilidade_sena: probabilidade(jogo.length) };
    },
  };
  return (rota, p = {}) => {
    const [base, id] = rota.split("/");
    if (!id) return rotas[base](p);
    const s = id === "ultimo" ? sorteios.at(-1) : sorteios.find(x => String(x.concurso) === id);
    if (!s) throw erro("Esse concurso não está na base.", "That draw is not in the data.", 404);
    return s;
  };
})();
