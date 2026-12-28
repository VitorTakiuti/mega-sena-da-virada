"""Analise da Mega-Sena: testes de acaso, modelos preditivos e popularidade das dezenas.

Uso: python analysis/analisar.py      (requer numpy, scipy, pandas, scikit-learn)
Grava analysis/resultados.json. Os palpites saem de gerar_palpites.py.
"""
import json, warnings
from itertools import combinations
from math import comb
from pathlib import Path
import numpy as np, pandas as pd
from scipy import stats
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression, RidgeCV
from sklearn.metrics import log_loss
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings("ignore")
RAIZ = Path(__file__).resolve().parent.parent
SEM = 20261228
VAL_INI, TESTE_INI, PASSO = 300, 600, 50   # protocolo fixado antes de olhar resultados
VAR0 = 6 * .1 * .9 * 54 / 59               # variancia dos acertos ao acaso (hipergeometrica)


def carregar():
    d = pd.read_csv(RAIZ / "data/clean/sorteios.csv")
    dz = d[[f"d{i}" for i in range(1, 7)]].to_numpy()
    return d, dz, binaria(dz)


def binaria(dz):
    X = np.zeros((len(dz), 60), int)
    X[np.arange(len(dz))[:, None], dz - 1] = 1
    return X


# ---------- 1. Ha padrao nos sorteios? ----------
def estat(dz):
    X = binaria(dz); f = X.sum(0); n = len(dz)
    co = np.triu(X.T @ X, 1)
    s = dz.sum(1); p = (dz % 2 == 0).sum(1)
    return {
        "frequencia_qui2": ((f - n / 10) ** 2).sum() / (n * .09) * 59 / 60,
        "dezena_mais_sorteada": f.max(), "dezena_menos_sorteada": -f.min(),
        "dupla_mais_repetida": co.max(),
        "repeticao_do_anterior": (X[1:] * X[:-1]).sum(1).mean(),
        "autocorrelacao_da_soma": np.corrcoef(s[1:], s[:-1])[0, 1],
        "media_da_soma": s.mean(), "media_de_pares": p.mean(),
        "consecutivos_por_sorteio": (np.diff(dz, axis=1) == 1).sum(1).mean(),
        "estabilidade_metade1_x_metade2": np.corrcoef(X[:n // 2].sum(0), X[n // 2:].sum(0))[0, 1],
    }


def testes_acaso(dz, R=5000):
    rng = np.random.default_rng(SEM)
    obs = estat(dz); sim = []
    for _ in range(R):
        a = np.sort(rng.random((len(dz), 60)).argpartition(6, 1)[:, :6] + 1, 1)
        sim.append(estat(a))
    sim = pd.DataFrame(sim); out = []
    uni = {"frequencia_qui2", "dezena_mais_sorteada", "dezena_menos_sorteada", "dupla_mais_repetida"}
    for k, v in obs.items():
        g = (1 + (sim[k] >= v - 1e-12).sum()) / (R + 1); l = (1 + (sim[k] <= v + 1e-12).sum()) / (R + 1)
        out.append({"teste": k, "observado": abs(float(v)) if k == "dezena_menos_sorteada" else float(v),
                    "esperado": float(abs(sim[k].mean()) if k == "dezena_menos_sorteada" else sim[k].mean()),
                    "p": float(g if k in uni else min(1, 2 * min(g, l)))})
    for r, q in zip(out, holm([r["p"] for r in out])): r["p_corrigido"] = q
    return out


def holm(ps):
    o = np.argsort(ps); m = len(ps); q = np.empty(m); a = 0
    for i, j in enumerate(o):
        a = max(a, min(1, (m - i) * ps[j])); q[j] = a
    return [float(x) for x in q]


# ---------- 2. Modelos preditivos ----------
NOMES = ["f10", "f30", "f100", "ftotal", "ewma", "atraso", "saiu_ontem", "vizinha", "coocorrencia"]


def atributos(X):
    """A[t, d, :] usa somente sorteios < t. A[n] serve para o proximo concurso."""
    n = len(X); C = np.vstack([np.zeros(60), X.cumsum(0)]); A = np.zeros((n + 1, 60, len(NOMES)))
    ew = np.full(60, .1); atr = np.zeros(60); co = np.zeros((60, 60))
    for t in range(1, n + 1):
        u = X[t - 1]; ew = .98 * ew + .02 * u; atr = np.where(u == 1, 0, atr + 1); co += np.outer(u, u)
        for j, w in enumerate((10, 30, 100)): A[t, :, j] = (C[t] - C[max(0, t - w)]) / min(t, w)
        A[t, :, 3] = C[t] / t; A[t, :, 4] = ew; A[t, :, 5] = atr; A[t, :, 6] = u
        A[t, :, 7] = np.r_[0, u[:-1]] + np.r_[u[1:], 0]
        k = co * (1 - np.eye(60)); A[t, :, 8] = (u @ k) / np.maximum(C[t], 1)
    return A


HEUR = {"mais_sorteadas": lambda a: a[:, 3], "quentes_30": lambda a: a[:, 1], "quentes_recente": lambda a: a[:, 4],
        "menos_sorteadas": lambda a: -a[:, 3], "atrasadas": lambda a: a[:, 5],
        "coocorrencia": lambda a: a[:, 8]}
ML = {"regressao_logistica": lambda: make_pipeline(StandardScaler(), LogisticRegression(C=.01)),
      "gradient_boosting": lambda: HistGradientBoostingClassifier(max_iter=60, learning_rate=.03, max_leaf_nodes=8,
                                                                  l2_regularization=10, random_state=SEM),
      "random_forest": lambda: RandomForestClassifier(300, max_depth=6, min_samples_leaf=50, n_jobs=-1, random_state=SEM),
      "rede_neural": lambda: make_pipeline(StandardScaler(), MLPClassifier((24, 12), alpha=1, early_stopping=True,
                                                                           random_state=SEM))}


def treinar(nome, A, X, ate):
    return ML[nome]().fit(A[30:ate].reshape(-1, len(NOMES)), X[30:ate].ravel())


def pontuar(A, X):
    """Notas por sorteio, sempre treinando so com o passado."""
    n = len(X); rng = np.random.default_rng(SEM); S = {}
    for k, f in HEUR.items():
        S[k] = np.array([f(A[t]) + rng.random(60) * 1e-9 for t in range(n)])
    for k in ML:
        S[k] = np.full((n, 60), .1)
        for ini in range(VAL_INI, n, PASSO):
            m = treinar(k, A, X, ini); fim = min(n, ini + PASSO)
            S[k][ini:fim] = m.predict_proba(A[ini:fim].reshape(-1, len(NOMES)))[:, 1].reshape(-1, 60)
        S[k] = S[k] + rng.random((n, 60)) * 1e-9
    S["conjunto_ml"] = np.mean([S[k] for k in ML], 0)
    return S


def acertos(S, X):
    top = np.argsort(-S, 1)[:, :6]
    return np.take_along_axis(X, top, 1).sum(1)


def avaliar(S, X):
    n = len(X); out = []
    for k, s in S.items():
        h = acertos(s, X); r = {"modelo": k}
        for rot, a, b in (("validacao", VAL_INI, TESTE_INI), ("teste", TESTE_INI, n)):
            m = h[a:b].mean(); r[rot] = float(m)
            r["p_" + rot] = float(stats.norm.sf((m - .6) / np.sqrt(VAR0 / (b - a))))
        r["melhor_no_teste"] = int(h[TESTE_INI:].max()); r["quadras_ou_mais"] = int((h[TESTE_INI:] >= 4).sum())
        if k in ML or k == "conjunto_ml":
            r["log_loss_teste"] = float(log_loss(X[TESTE_INI:].ravel(), s[TESTE_INI:].ravel()))
        out.append(r)
    for r, q in zip(out, holm([r["p_teste"] for r in out])): r["p_teste_corrigido"] = q
    return out


# ---------- 3. Popularidade: o que os apostadores marcam ----------
def preco(c):
    return np.where(c < Q1, 4.5, np.where(c < Q2, 5.0, 6.0))
Q1, Q2 = 2588, None  # Q2 detectado nos dados


def detectar_q2(d):
    cent = (d.arrecadacao_total * 100).round().astype("int64")
    nao6 = d.concurso[cent % 600 != 0]
    return int(nao6.max() + 1)


def padroes(dz):
    dz = np.atleast_2d(dz); dec = (dz - 1) // 10; col = (dz - 1) % 10
    mx = lambda a: np.array([np.bincount(x).max() for x in a])
    return np.c_[(np.diff(dz, axis=1) == 1).sum(1), mx(dec), mx(col), np.abs((dz % 2).sum(1) - 3), dz.std(1)]


def desenho(dz):
    return np.c_[binaria(np.atleast_2d(dz)), padroes(dz) / [1, 1, 1, 1, 10]]


def popularidade(d, dz):
    bil = d.arrecadacao_total.to_numpy() / preco(d.concurso.to_numpy())
    y = np.log(d.ganhadores_quadra.to_numpy() / (bil * 15 * comb(54, 2) / comb(60, 6)))
    D = desenho(dz); reg = (d.virada == 0).to_numpy(); al = np.logspace(-1, 3, 20)
    tr = reg & (np.arange(len(d)) < TESTE_INI); te = reg & ~tr
    m = RidgeCV(al).fit(D[tr], y[tr]); pr = m.predict(D)
    r2 = 1 - ((y[te] - pr[te]) ** 2).sum() / ((y[te] - y[tr].mean()) ** 2).sum()
    qt = np.array_split(np.argsort(pr[te]), 5)  # quintis previstos x ganhadores reais, fora da amostra
    quintis = [round(float(np.exp(y[te])[q].mean() / np.exp(y[te]).mean()), 2) for q in qt]
    v = ~reg
    m = RidgeCV(al).fit(D[reg], y[reg]); idx = m.predict(D)
    # Quanto o indice (feito com quadras) explica o numero de ganhadores da sena? Poisson: log E = a + b*idx
    g = d.ganhadores_sena.to_numpy()[te]; lam0 = bil[te] / comb(60, 6); Z = np.c_[np.ones(te.sum()), pr[te]]
    b = np.zeros(2)
    for _ in range(50):
        mu = lam0 * np.exp(Z @ b); H = Z.T @ (Z * mu[:, None]); b += np.linalg.solve(H, Z.T @ (g - mu))
    coef = pd.Series(m.coef_[:60], range(1, 61)).sort_values()
    return m, {
        "r2_fora_da_amostra": float(r2), "correlacao_fora_da_amostra": float(np.corrcoef(y[te], pr[te])[0, 1]),
        "concursos_teste": int(te.sum()), "quintis_fora_da_amostra": quintis,
        "correlacao_nas_7_viradas": float(np.corrcoef(y[v], idx[v])[0, 1]),
        "viradas_observado_x_previsto": [[int(a), round(float(np.exp(o)), 3), round(float(np.exp(p)), 3)]
                                         for a, o, p in zip(d.ano_virada[v], y[v], idx[v])],
        "sena_poisson": {"intercepto": float(b[0]), "expoente": float(b[1]),
                         "erro_padrao": float(np.sqrt(np.linalg.inv(H)[1, 1]))},
        "indice_medio_regular": float(np.exp(y[reg]).mean()),
        "menos_marcadas": [int(i) for i in coef.index[:15]], "mais_marcadas": [int(i) for i in coef.index[::-1][:15]],
        "efeito_por_dezena": {int(k): round(float(x), 4) for k, x in coef.sort_index().items()}}


def historico(X):
    """As dezenas 'quentes' dos 7 anos tambem eram antes? (concursos 1 a 2219, base bruta)"""
    f = pd.read_csv(RAIZ / "data/raw/fonte2_loteriascaixa-api_1-3099.csv")
    a = binaria(np.array([[int(x) for x in s.split()] for s in f[f.concurso < 2220].dezenas]))
    r, p = stats.spearmanr(a.sum(0), X.sum(0))
    top = np.argsort(-X.sum(0), kind="stable")[:10]
    return {"concursos_antigos": len(a), "spearman": float(r), "p": float(p),
            "top10_dos_7_anos": [int(i + 1) for i in top],
            "top10_frequencia_7_anos": float(X[:, top].mean()), "top10_frequencia_antes": float(a[:, top].mean())}


def main():
    global Q2
    d, dz, X = carregar(); Q2 = detectar_q2(d)
    A = atributos(X); S = pontuar(A, X); av = avaliar(S, X)
    esc = max(av, key=lambda r: r["validacao"])  # escolhido SO pela validacao
    n = len(X); nt = n - TESTE_INI
    # controle positivo: o protocolo enxerga um vies se ele existir?
    rng = np.random.default_rng(SEM); w = np.ones(60); w[:6] = 1.5
    B = binaria(np.array([np.sort(rng.choice(60, 6, False, w / w.sum()) + 1) for _ in range(n)]))
    hB = acertos(np.array([a[:, 3] for a in atributos(B)[:n]]), B)[TESTE_INI:]
    _, pop = popularidade(d, dz)
    res = {"dados": {"sorteios": n, "de": int(d.concurso.min()), "ate": int(d.concurso.max()),
                     "preco_5_reais_desde": Q1, "preco_6_reais_desde": Q2},
           "protocolo": {"aquecimento": VAL_INI, "validacao": TESTE_INI - VAL_INI, "teste": nt, "retreino_a_cada": PASSO},
           "testes_acaso": testes_acaso(dz), "historico_1_2219": historico(X),
           "modelos": av, "log_loss_acaso": float(log_loss(X[TESTE_INI:].ravel(), np.full(nt * 60, .1))),
           "escolhido_na_validacao": esc["modelo"],
           "margem_do_acaso_95": [.6 - 1.96 * (VAR0 / nt) ** .5, .6 + 1.96 * (VAR0 / nt) ** .5],
           "controle_positivo": {"descricao": "loteria simulada com 6 dezenas de peso 50% maior",
                                 "media_no_teste": float(hB.mean()),
                                 "p": float(stats.norm.sf((hB.mean() - .6) / (VAR0 / nt) ** .5))},
           "popularidade": pop}
    (RAIZ / "analysis/resultados.json").write_text(json.dumps(res, ensure_ascii=False, indent=2), encoding="utf-8")
    return res


if __name__ == "__main__":
    r = main()
    print(json.dumps(r, ensure_ascii=False, indent=1))
