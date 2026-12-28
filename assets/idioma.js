"use strict";
/* Português / English. L(pt, en) devolve o texto no idioma atual. */
let idioma = (() => {
  const pedido = new URLSearchParams(location.search).get("lang");
  let salvo; try { salvo = localStorage.getItem("idioma"); } catch { /* sem armazenamento */ }
  for (const x of [pedido, salvo]) if (x === "pt" || x === "en") return x;
  return (navigator.language || "pt").toLowerCase().startsWith("pt") ? "pt" : "en";
})();
const L = (pt, en) => idioma === "en" ? en : pt;
const local = () => L("pt-BR", "en-US");
