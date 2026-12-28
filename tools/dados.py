"""Leitura, validação e estatísticas da Mega-Sena. Só biblioteca padrão."""
import csv
import json
import math
from collections import Counter
from datetime import date
from itertools import combinations
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
TESTE = Path(__file__).resolve().parent / "dados_teste"
AVISO = ("Cada sorteio da Mega-Sena é aleatório e independente dos anteriores. "
         "Nenhuma análise aumenta a chance de acerto: um jogo de 6 dezenas tem sempre "
         "1 chance em 50.063.860 de fazer a sena.")
OBRIGATORIAS = ["concurso", "data", "d1", "d2", "d3", "d4", "d5", "d6", "virada"]
OPCIONAIS = ["ordem_sorteio", "ano_virada", "ganhadores_sena", "ganhadores_quina",
             "ganhadores_quadra", "rateio_sena", "rateio_quina", "rateio_quadra",
             "arrecadacao_total", "acumulou"]


def caminhos(teste=False):
    if teste:
        return TESTE / "sorteios.csv", TESTE / "metadata.json", TESTE / "palpites.json"
    return (RAIZ / "data/clean/sorteios.csv", RAIZ / "data/clean/metadata.json",
            RAIZ / "analysis/palpites.json")


def _inteiro(texto):
    if not (texto.isascii() and texto.isdigit()):
        raise ValueError(f"'{texto}' não é um inteiro válido")
    return int(texto)


def _data(texto):
    if len(texto) != 10:
        raise ValueError(f"data '{texto}' fora do formato AAAA-MM-DD")
    return date.fromisoformat(texto)


def _logico(texto):
    if texto not in ("0", "1"):
        raise ValueError(f"'{texto}' deveria ser 0 ou 1")
    return texto == "1"


def _dinheiro(texto):
    valor = float(texto)
    if not math.isfinite(valor) or valor < 0:
        raise ValueError(f"valor em reais inválido: '{texto}'")
    return valor


def checar_dezenas(dezenas, minimo=6, maximo=6):
    if not isinstance(dezenas, list) or any(type(d) is not int for d in dezenas):
        raise ValueError("as dezenas precisam ser números inteiros")
    if not minimo <= len(dezenas) <= maximo:
        faixa = str(minimo) if minimo == maximo else f"de {minimo} a {maximo}"
        raise ValueError(f"são necessárias {faixa} dezenas, mas vieram {len(dezenas)}")
    if any(not 1 <= d <= 60 for d in dezenas):
        raise ValueError("as dezenas precisam estar entre 1 e 60")
    if len(set(dezenas)) != len(dezenas):
        raise ValueError("há dezenas repetidas")


def _linha(bruta):
    r = {k: (v or "").strip() for k, v in bruta.items() if isinstance(k, str)}
    if None in bruta:
        raise ValueError("há mais colunas que o cabeçalho")

    def opcional(nome, conversor):
        return conversor(r[nome]) if r.get(nome) else None

    dezenas = [_inteiro(r[f"d{i}"]) for i in range(1, 7)]
    checar_dezenas(dezenas)
    if dezenas != sorted(dezenas):
        raise ValueError("dezenas fora de ordem crescente")
    ordem = opcional("ordem_sorteio", lambda t: [_inteiro(x) for x in t.split("-")])
    if ordem is not None and sorted(ordem) != dezenas:
        raise ValueError("ordem_sorteio não corresponde às dezenas")
    virada, ano = _logico(r["virada"]), opcional("ano_virada", _inteiro)
    if virada != (ano is not None):
        raise ValueError("ano_virada deve existir somente quando virada=1")
    faixas = ("sena", "quina", "quadra")
    return {
        "concurso": _inteiro(r["concurso"]), "data": _data(r["data"]).isoformat(),
        "dezenas": dezenas, "ordem_sorteio": ordem, "virada": virada, "ano_virada": ano,
        "ganhadores": {f: opcional(f"ganhadores_{f}", _inteiro) for f in faixas},
        "rateio": {f: opcional(f"rateio_{f}", _dinheiro) for f in faixas},
        "arrecadacao_total": opcional("arrecadacao_total", _dinheiro),
        "acumulou": opcional("acumulou", _logico),
    }


def _recusar_constante(nome):
    raise ValueError(f"{nome} não é permitido em JSON; use null")


def _ler_json(caminho):
    dados = json.loads(caminho.read_text(encoding="utf-8-sig"), parse_constant=_recusar_constante)
    if not isinstance(dados, dict):
        raise ValueError("o arquivo deveria conter um objeto JSON")
    return dados


def _checar_teste(meta, teste):
    if type(meta.get("teste")) is not bool:
        raise ValueError("falta o campo 'teste' (true ou false)")
    if meta["teste"] != teste:
        raise ValueError("arquivo de teste misturado com dados reais (campo 'teste')")


def carregar_sorteios(teste=False):
    """Devolve dict com situacao, sorteios (crescente), meta, problemas, avisos."""
    csv_, meta_, _ = caminhos(teste)
    base = {"situacao": "ok", "sorteios": [], "meta": {}, "problemas": [], "avisos": []}
    if not csv_.exists():
        return {**base, "situacao": "sem_dados",
                "problemas": ["Os dados validados ainda não chegaram (data/clean/sorteios.csv)."]}
    problemas, avisos, sorteios, meta = [], [], [], {}
    try:
        meta = _ler_json(meta_)
        _checar_teste(meta, teste)
        for campo in ("fontes", "lacunas", "observacoes"):
            if not isinstance(meta.get(campo, []), list):
                raise ValueError(f"'{campo}' deveria ser uma lista")
    except FileNotFoundError:
        problemas.append("metadata.json não encontrado")
    except (ValueError, OSError) as e:
        problemas.append(f"metadata.json: {e}")
    try:
        with csv_.open(encoding="utf-8-sig", newline="") as f:
            leitor = csv.DictReader(f)
            colunas = leitor.fieldnames or []
            faltam = [c for c in OBRIGATORIAS if c not in colunas]
            if faltam:
                problemas.append("sorteios.csv sem as colunas: " + ", ".join(faltam))
            else:
                extras = [c for c in colunas if c not in OBRIGATORIAS + OPCIONAIS]
                if extras:
                    avisos.append("Colunas ignoradas: " + ", ".join(extras))
                for bruta in leitor:
                    try:
                        sorteios.append(_linha(bruta))
                    except ValueError as e:
                        problemas.append(f"sorteios.csv, linha {leitor.line_num}: {e}")
                if not sorteios and not problemas:
                    problemas.append("sorteios.csv está vazio")
    except (OSError, UnicodeDecodeError, csv.Error) as e:
        problemas.append(f"sorteios.csv: {e}")
    anos_virada = set()
    for s in sorteios:
        if s["virada"]:
            if s["ano_virada"] in anos_virada:
                problemas.append(f"mais de uma Virada em {s['ano_virada']}")
            anos_virada.add(s["ano_virada"])
        g = s["ganhadores"]["sena"]
        if s["acumulou"] is not None and g is not None and s["acumulou"] != (g == 0):
            avisos.append(f"Concurso {s['concurso']}: 'acumulou' não combina com ganhadores da sena.")
    for a, b in zip(sorteios, sorteios[1:]):
        if b["concurso"] <= a["concurso"]:
            problemas.append(f"concurso {b['concurso']} repetido ou fora de ordem")
        elif b["data"] < a["data"]:
            problemas.append(f"concurso {b['concurso']} tem data anterior à do {a['concurso']}")
    if sorteios and not problemas:
        presentes = {s["concurso"] for s in sorteios}
        faltam = [c for c in range(min(presentes), max(presentes)) if c not in presentes]
        ocultas = [c for c in faltam if c not in meta.get("lacunas", [])]
        if ocultas:
            avisos.append(f"{len(ocultas)} concurso(s) faltando sem declaração em 'lacunas': "
                          + ", ".join(map(str, ocultas[:10])) + ("..." if len(ocultas) > 10 else ""))
        if faltam and len(ocultas) < len(faltam):
            avisos.append(f"{len(faltam) - len(ocultas)} concurso(s) sem dados, declarados na validação.")
    if problemas:
        return {**base, "situacao": "invalido", "meta": meta, "problemas": problemas, "avisos": avisos}
    return {**base, "sorteios": sorteios, "meta": meta, "avisos": avisos}


def probabilidade(n):
    """Chance de sena de um jogo com n dezenas."""
    valor = math.comb(n, 6) / math.comb(60, 6)
    return {"valor": valor, "um_em": round(1 / valor)}


def carregar_palpites(teste=False):
    """Devolve (palpites ou None, motivo ou None)."""
    caminho = caminhos(teste)[2]
    if not caminho.exists():
        return None, "A análise ainda não gerou palpites."
    try:
        p = _ler_json(caminho)
        _checar_teste(p, teste)
        for campo in ("gerado_em", "metodologia"):
            if not isinstance(p.get(campo), str) or not p[campo].strip():
                raise ValueError(f"falta '{campo}'")
        if type(p.get("dados_ate_concurso")) is not int:
            raise ValueError("falta 'dados_ate_concurso'")
        if not isinstance(p.get("palpites"), list) or not p["palpites"]:
            raise ValueError("a lista 'palpites' está vazia")
        ids = set()
        for item in p["palpites"]:
            if not isinstance(item, dict):
                raise ValueError("cada palpite deveria ser um objeto")
            for campo in ("id", "titulo", "justificativa"):
                if not isinstance(item.get(campo), str) or not item[campo].strip():
                    raise ValueError(f"palpite sem '{campo}'")
            if item["id"] in ids:
                raise ValueError(f"id repetido: {item['id']}")
            ids.add(item["id"])
            checar_dezenas(item.get("dezenas"), 6, 20)
            if item["dezenas"] != sorted(item["dezenas"]):
                raise ValueError(f"palpite {item['id']}: dezenas fora de ordem crescente")
            item["probabilidade_sena"] = probabilidade(len(item["dezenas"]))
    except (ValueError, OSError) as e:
        return None, f"O arquivo de palpites tem um problema: {e}"
    return p, None


def _p_qui2(x, gl):
    """P(X >= x) da qui-quadrado, pela série da gama incompleta."""
    if x <= 0:
        return 1.0
    a, z = gl / 2, x / 2
    termo = soma = 1 / a
    k = a
    while termo > soma * 1e-15:
        k += 1
        termo *= z / k
        soma += termo
    return min(1.0, max(0.0, 1 - soma * math.exp(-z + a * math.log(z) - math.lgamma(a))))


def teste_aleatoriedade(freq, n):
    if n < 100:
        return None
    # As 6 dezenas saem sem reposição; o fator corrige a variância para gl = 59.
    p = 6 / 60
    qui = sum((freq[d] - n * p) ** 2 for d in range(1, 61)) / (n * p * (1 - p)) * 59 / 60
    pv = _p_qui2(qui, 59)
    ok = pv >= 0.05
    return {"qui_quadrado": round(qui, 2), "graus_liberdade": 59, "p_valor": round(pv, 4),
            "compativel_com_acaso": ok,
            "explicacao": ("As diferenças de frequência entre as dezenas são do tamanho que o puro acaso produz."
                           if ok else
                           "As diferenças estão maiores que o usual para o acaso neste recorte. Isso ocorre em cerca "
                           "de 1 a cada 20 recortes mesmo em sorteios justos e não permite prever o próximo.")}


def estatisticas(sorteios):
    """sorteios em ordem crescente de concurso."""
    n = len(sorteios)
    freq, duplas, pares, ultimo = Counter(), Counter(), Counter(), {}
    for i, s in enumerate(sorteios):
        freq.update(s["dezenas"])
        duplas.update(combinations(s["dezenas"], 2))
        pares[sum(d % 2 == 0 for d in s["dezenas"])] += 1
        for d in s["dezenas"]:
            ultimo[d] = i
    somas = [sum(s["dezenas"]) for s in sorteios]
    return {
        "total_sorteios": n,
        "frequencia_esperada": round(n / 10, 2),
        "dezenas": [{"dezena": d, "frequencia": freq[d],
                     "percentual": round(100 * freq[d] / n, 2) if n else 0.0,
                     "atraso": n - 1 - ultimo[d] if d in ultimo else None,
                     "ultimo_concurso": sorteios[ultimo[d]]["concurso"] if d in ultimo else None}
                    for d in range(1, 61)],
        "pares_por_sorteio": [{"pares": k, "sorteios": pares[k]} for k in range(7)],
        "faixas": [{"faixa": f"{a}-{a + 9}", "frequencia": sum(freq[d] for d in range(a, a + 10))}
                   for a in range(1, 61, 10)],
        "soma": {"media": round(sum(somas) / n, 2), "minima": min(somas), "maxima": max(somas)} if n else None,
        "duplas_mais_frequentes": [{"dezenas": list(k), "frequencia": v}
                                   for k, v in sorted(duplas.items(), key=lambda x: (-x[1], x[0]))[:10]],
        "teste_aleatoriedade": teste_aleatoriedade(freq, n),
    }


def conferir(sorteios, dezenas):
    jogo, premiados, contagem = set(dezenas), [], {"sena": 0, "quina": 0, "quadra": 0}
    for s in reversed(sorteios):
        acertos = len(jogo.intersection(s["dezenas"]))
        if acertos >= 4:
            contagem[{4: "quadra", 5: "quina", 6: "sena"}[acertos]] += 1
            premiados.append({"concurso": s["concurso"], "data": s["data"], "virada": s["virada"],
                              "dezenas": s["dezenas"], "acertos": acertos})
    return {"dezenas": sorted(jogo), "sorteios_conferidos": len(sorteios), "contagem": contagem,
            "premiados": premiados, "probabilidade_sena": probabilidade(len(jogo)), "aviso": AVISO}
