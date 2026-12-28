"""Confere os dados brutos e grava data/clean/.

Uso: python data/limpar_dados.py
Se qualquer conferência falhar, nada é gravado.
"""
import csv
import json
import os
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAW, CLEAN = AQUI / "raw", AQUI / "clean"
PRIMEIRO, ULTIMO = 2220, 3099
VIRADAS = {2220: 2019, 2330: 2020, 2440: 2021, 2550: 2022, 2670: 2023, 2810: 2024, 2955: 2025}
COLUNAS = ("concurso data d1 d2 d3 d4 d5 d6 ordem_sorteio virada ano_virada ganhadores_sena ganhadores_quina "
           "ganhadores_quadra rateio_sena rateio_quina rateio_quadra arrecadacao_total acumulou").split()


def dia(texto):
    return datetime.strptime(texto, "%d/%m/%Y").date()


def main():
    with (RAW / "caixa_api_megasena_2220-3099.jsonl").open(encoding="utf-8") as f:
        brutos = sorted((json.loads(l) for l in f if l.strip()), key=lambda j: j["numero"])
    with (RAW / "fonte2_loteriascaixa-api_1-3099.csv").open(encoding="utf-8-sig", newline="") as f:
        fonte2 = {int(r["concurso"]): r for r in csv.DictReader(f)}
    erros, linhas, anterior = [], [], None
    if [j["numero"] for j in brutos] != list(range(PRIMEIRO, ULTIMO + 1)):
        erros.append("há concurso faltando ou repetido")
    for j in brutos:
        n, data = j["numero"], dia(j["dataApuracao"])
        dez = [int(x) for x in j["listaDezenas"]]
        ordem = [int(x) for x in j["dezenasSorteadasOrdemSorteio"]]
        faixas = {f["faixa"]: (f["numeroDeGanhadores"], f["valorPremio"]) for f in j["listaRateioPremio"]}
        (gs, rs), (gq, rq), (gd, rd) = faixas[1], faixas[2], faixas[3]
        testes = {
            "dezenas inválidas": len(set(dez)) == 6 and dez == sorted(dez) and 1 <= dez[0] and dez[-1] <= 60,
            "ordem do sorteio não bate com as dezenas": sorted(ordem) == dez,
            "acumulado não bate com ganhadores": j["acumulado"] == (gs == 0),
            "prêmio sem ganhador ou ganhador sem prêmio": all((g == 0) == (r == 0) for g, r in faixas.values()),
            "arrecadação ausente": j["valorArrecadado"] > 0,
            "cidades não somam os ganhadores": sum(m["ganhadores"] for m in j["listaMunicipioUFGanhadores"]) == gs,
            "marcação de concurso especial inesperada":
                (j["indicadorConcursoEspecial"] == 2) == (n in VIRADAS or n == 3010),
        }
        if anterior:
            testes["data fora de ordem"] = data > dia(anterior["dataApuracao"])
        o = fonte2.get(n)
        testes["diverge da segunda fonte"] = bool(o) and (
            o["data"] == data.isoformat() and [int(x) for x in o["dezenas"].split()] == dez
            and int(o["ganhadores_sena"]) == gs
            and [float(o[c]) for c in ("premio_sena", "premio_quina", "premio_quadra")] == [rs, rq, rd])
        erros += [f"concurso {n}: {m}" for m, ok in testes.items() if not ok]
        linhas.append([n, data.isoformat(), *dez, "-".join(map(str, ordem)), int(n in VIRADAS), VIRADAS.get(n, ""),
                       gs, gq, gd, *(f"{v:.2f}" for v in (rs, rq, rd, j["valorArrecadado"])), int(j["acumulado"])])
        anterior = j
    if erros:
        print("Nada foi gravado:", *erros[:30], sep="\n  ")
        return 1
    meta = {
        "teste": False,
        "gerado_em": datetime.now(timezone(timedelta(hours=-3))).isoformat(timespec="seconds"),
        "fontes": [
            {"nome": "Loterias Caixa (API oficial)",
             "url": "https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena"},
            {"nome": "Segunda fonte: dadosdamega (API comunitária)", "url": "https://github.com/silviosolano/dadosdamega"},
        ],
        "lacunas": [],
        "observacoes": [
            "880 concursos, do 2220 (31/12/2019) ao 3099 (15/12/2026), sem lacunas e sem correções de valores.",
            "O concurso anterior ao 2220 foi em 21/12/2019. Os sorteios regulares pararam após o 3099; o próximo é o "
            "3100, a Mega da Virada, em 01/01/2027.",
            "A Mega da Virada de 2025 (concurso 2955) foi sorteada em 01/01/2026.",
            "O concurso 3010 (24/05/2026) é o especial Mega-Sena 30 Anos e não conta como Virada.",
            "Quando ninguém acerta a sena, o rateio aparece como 0.00, como a Caixa publica.",
            "As bases completas têm a Caixa como origem comum; notícias da época foram conferidas só por amostra.",
        ],
    }
    CLEAN.mkdir(exist_ok=True)
    tmp = CLEAN / "metadata.json.tmp"
    tmp.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp2 = CLEAN / "sorteios.csv.tmp"
    with tmp2.open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(COLUNAS)
        w.writerows(linhas)
    os.replace(tmp, CLEAN / "metadata.json")
    os.replace(tmp2, CLEAN / "sorteios.csv")
    print(f"{len(linhas)} concursos conferidos e gravados em {CLEAN}")
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())
