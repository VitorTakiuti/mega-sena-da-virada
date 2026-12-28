"""Gera assets/dados.js a partir de data/clean e analysis/palpites.json. Só biblioteca padrão.
Builds assets/dados.js from data/clean and analysis/palpites.json. Standard library only.

Uso / Usage: python tools/gerar_site.py
"""
import json
import sys

import dados


def montar():
    base = dados.carregar_sorteios()
    palpites, motivo = dados.carregar_palpites()
    if base["situacao"] != "ok" or palpites is None:
        raise SystemExit("\n  ".join(["Nada foi gerado / Nothing was generated:", *base["problemas"], motivo or ""]))
    meta = base["meta"]
    en = json.loads((dados.RAIZ / "tools/textos.en.json").read_text(encoding="utf-8"))
    # Evita publicar uma tradução que descreve dados ou palpites antigos.
    if (en["dados_gerado_em"], en["palpites_gerado_em"]) != (meta["gerado_em"], palpites["gerado_em"]):
        raise SystemExit("tools/textos.en.json está desatualizado: revise os textos e as duas datas 'gerado_em'.\n"
                         "tools/textos.en.json is out of date: review its texts and both 'gerado_em' dates.")
    if len(en["fontes"]) != len(meta["fontes"]) or len(en["observacoes"]) != len(meta["observacoes"]):
        raise SystemExit("tools/textos.en.json: número de fontes ou observações diferente / count mismatch")
    ingles = {**palpites, "resumo": en["resumo"], "metodologia": en["metodologia"],
              "validacao": {**palpites["validacao"], "descricao": en["validacao_descricao"]},
              "palpites": [{**p, "titulo": en["palpites"][p["id"]][0], "justificativa": en["palpites"][p["id"]][1]}
                           for p in palpites["palpites"]]}
    return {
        "sorteios": base["sorteios"],
        "meta": {"gerado_em": meta["gerado_em"],
                 "pt": {"fontes": meta["fontes"], "observacoes": meta["observacoes"]},
                 "en": {"fontes": [{**f, "nome": n} for f, n in zip(meta["fontes"], en["fontes"])],
                        "observacoes": en["observacoes"]}},
        "palpites": {"pt": palpites, "en": ingles},
    }


def main():
    d = montar()
    texto = json.dumps(d, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    (dados.RAIZ / "assets/dados.js").write_text(
        "/* Gerado por tools/gerar_site.py; não editar. / Generated file; do not edit. */\nwindow.DADOS=" + texto + ";\n",
        encoding="utf-8", newline="\n")
    print(f"assets/dados.js: {len(d['sorteios'])} concursos / draws")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main()
