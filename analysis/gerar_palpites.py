"""Gera analysis/palpites.json. Rode analisar.py antes."""
import json
from datetime import datetime, timedelta, timezone
import numpy as np
from sklearn.linear_model import RidgeCV
import analisar as an

d, dz, X = an.carregar(); an.Q2 = an.detectar_q2(d)
res = json.loads((an.RAIZ / "analysis/resultados.json").read_text(encoding="utf-8"))
A = an.atributos(X); n = len(X); hoje = A[n]
modelo_pop, _ = an.popularidade(d, dz)
rng = np.random.default_rng(an.SEM)
C = np.sort(rng.random((200_000, 60)).argpartition(6, 1)[:, :6] + 1, 1)
C = np.unique(C, axis=0)
idx = np.exp(modelo_pop.predict(an.desenho(C))); media = idx.mean()
rel = lambda j: float(np.exp(modelo_pop.predict(an.desenho(np.array(j))))[0] / media)

# perfil comum: evita desenhos que muita gente marca e que o modelo quase nao viu
P = an.padroes(C); soma = C.sum(1); pares = (C % 2 == 0).sum(1)
decs = np.array([len(set(x)) for x in (C - 1) // 10])
ok = (P[:, 0] <= 1) & (P[:, 1] <= 2) & (P[:, 2] <= 2) & (pares >= 2) & (pares <= 4) & (decs >= 4) \
     & (soma >= np.quantile(soma, .1)) & (soma <= np.quantile(soma, .9))
o = np.argsort(np.where(ok, idx, 9)); j1 = C[o[0]]
j2 = next(C[i] for i in o if not set(C[i]) & set(j1))

top = lambda s: np.sort(np.argsort(-s, kind="stable")[:6] + 1)
esc = res["escolhido_na_validacao"]
nota = an.treinar(esc, A, X, n).predict_proba(hoje)[:, 1]
j3 = top(nota)
j4 = top(hoje[:, 3] + hoje[:, 4] * 1e-6)
j5 = top(hoje[:, 5])
eq = (decs == 6) & (pares == 3) & (P[:, 0] == 0) & (abs(soma - 183) <= 15)
j6 = C[np.argmax(np.where(eq, nota[C - 1].sum(1), -9))]

f, at = X.sum(0), hoje[:, 5].astype(int)
lista = lambda j, v: ", ".join(f"{x:02d} ({v[x - 1]})" for x in j)
item = lambda i, t, e, j, w: {"id": i, "titulo": t, "estrategia": e, "dezenas": [int(x) for x in j], "justificativa": w,
                              "popularidade_relativa": round(rel(j), 2)}
q1 = round((1 - res["popularidade"]["quintis_fora_da_amostra"][0]) * 100)
nota_pop = (f"Combinação que, no conjunto, os apostadores tendem a marcar pouco. Nos {res['popularidade']['concursos_teste']} concursos de teste, os "
            f"resultados previstos como menos populares tiveram {q1}% menos ganhadores de quadra que a média. A chance de "
            "acertar é a mesma; a vantagem possível é dividir o prêmio com menos gente. Na sena, os dados ainda não "
            "bastam para confirmar esse efeito.")
v = next(r for r in res["modelos"] if r["modelo"] == esc)
pals = [
    item("menos-dividido-1", "Menos dividido (minha escolha)", "popularidade", j1, nota_pop),
    item("menos-dividido-2", "Menos dividido 2", "popularidade", j2, "Nenhuma dezena em comum com o anterior. " + nota_pop),
    item("modelo-ia", "Escolha do modelo", "aprendizado_de_maquina", j3,
         "As seis dezenas com maior nota do modelo que se saiu melhor na etapa de escolha (floresta aleatória). "
         "Em sorteios que ele não conhecia, acertou o mesmo que o acaso. "
         "Pequenas mudanças no treino trocam parte das dezenas."),
    item("mais-sorteadas", "Mais sorteadas", "frequencia", j4,
         f"As que mais saíram nos {n} concursos, com o número de vezes: {lista(j4, f)}. O esperado era {n // 10}. "
         f"O desempate entre as que têm {f[j4 - 1].min()} foi pela média que dá mais peso aos sorteios recentes. Diferenças desse tamanho aparecem por acaso."),
    item("mais-atrasadas", "Mais atrasadas", "atraso", j5,
         f"As que estão há mais concursos sem sair: {lista(j5, at)}. Atraso não torna uma dezena mais provável."),
    item("equilibrado", "Equilibrado", "equilibrio", j6,
         f"Uma dezena de cada faixa de dez, três pares e três ímpares, soma {j6.sum()} (a média é 183). "
         "Entre as combinações assim que foram sorteadas para comparação, é a de maior nota no modelo."),
]
saida = {
    "teste": False, "gerado_em": datetime.now(timezone(timedelta(hours=-3))).isoformat(timespec="seconds"),
    "dados_ate_concurso": int(d.concurso.max()), "concurso_alvo": 3100,
    "resumo": "Não encontramos padrão que permita prever as dezenas: nenhum modelo superou o acaso de forma confiável. "
              "O que os dados mostram é quais dezenas os apostadores marcam mais. Por isso o jogo principal é uma "
              "combinação pouco popular, que não aumenta a chance de ganhar, mas pode reduzir a divisão do prêmio.",
    "metodologia": f"Analisamos {n} concursos (2220 a 3099) e comparamos 11 estratégias, de dezenas quentes a redes neurais. "
                   "Cada uma só viu sorteios anteriores ao que tentava prever. Uma parte serviu para escolher o modelo e os "
                   f"{n - an.TESTE_INI} concursos finais, para testá-lo. A popularidade das dezenas foi estimada pelo número de "
                   "ganhadores da quadra em relação às apostas vendidas.",
    "validacao": {"descricao": f"Média de acertos por jogo de 6 dezenas nos {n - an.TESTE_INI} concursos finais, com o modelo "
                               "escolhido antes desse teste, comparada à média esperada de um jogo aleatório.",
                  "media_acertos_modelo": round(v["teste"], 3), "media_acertos_acaso": 0.6,
                  "melhor_que_acaso": bool(v["p_teste_corrigido"] < .05)},
    "palpites": pals}
(an.RAIZ / "analysis/palpites.json").write_text(json.dumps(saida, ensure_ascii=False, indent=2), encoding="utf-8")

if __name__ == "__main__":
    print(json.dumps(saida, ensure_ascii=False, indent=1))
    print("faixa do indice p1/p50/p99:", np.quantile(idx / media, [.01, .5, .99]).round(2))
    D = an.desenho(dz); y = np.log(d.ganhadores_quadra / (d.arrecadacao_total / an.preco(d.concurso)))
    reg = (d.virada == 0).to_numpy()
    for nome, m in (("1a metade", np.arange(n) < n // 2), ("2a metade", np.arange(n) >= n // 2)):
        q = RidgeCV(np.logspace(-1, 3, 20)).fit(D[m & reg], y[m & reg]); base = np.exp(q.predict(an.desenho(C[:50000]))).mean()
        print(nome, [round(float(np.exp(q.predict(an.desenho(np.array(p['dezenas'])))[0]) / base), 2) for p in pals])
    for s in range(4):
        an.SEM = s; print("semente", s, top(an.treinar(esc, A, X, n).predict_proba(hoje)[:, 1]))
