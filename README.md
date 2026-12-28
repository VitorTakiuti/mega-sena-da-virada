# Mega-Sena da Virada

**Português** | [English](README.en.md)

Resultados da Mega-Sena dos últimos 7 anos, estatísticas das dezenas, palpites para a Mega da Virada 2026 e um conferidor de jogos. Funciona no navegador, em português e inglês, sem instalar nada e sem internet depois de baixado.

![Tela inicial](docs/inicio.png)

> **Palpite não é previsão.** Cada sorteio é aleatório e independente dos anteriores. Nenhuma análise aumenta a chance de acerto: um jogo de 6 dezenas tem sempre 1 chance em 50.063.860 de fazer a sena.

## Como usar em qualquer computador

1. Nesta página do GitHub, clique em **Code** e depois em **Download ZIP**.
2. Extraia o ZIP: no Windows, clique nele com o botão direito e escolha **Extrair tudo**.
3. Na pasta extraída, abra o arquivo **index.html**.

Para trocar o idioma, use os botões **PT** e **EN** no topo.

Se o GitHub Pages estiver ativo neste repositório (**Settings → Pages → Deploy from a branch → main**), o programa também abre direto por um link, no computador ou no celular.

## O que tem

| Tela | O que mostra |
|---|---|
| Início | Último resultado e todas as Viradas desde 2019 |
| Resultados | 880 concursos, com filtros por ano, tipo e dezenas |
| Números | Quantas vezes cada dezena saiu e há quanto tempo não sai |
| Palpites | Seis jogos, cada um com o critério usado |
| Meu jogo | Monte um jogo e veja como ele teria ido no passado |
| Dados | Fontes e observações da validação |

Os dados vão do concurso 2220 (31/12/2019) ao 3099 (15/12/2026) e **não se atualizam sozinhos**. A origem é a Caixa; veja [as fontes](data/raw/FONTES.md) e [a validação](data/clean/VALIDACAO.md).

A análise comparou 11 estratégias e nenhuma superou o acaso. Os detalhes estão no [relatório](analysis/RELATORIO.md).

## Para quem quer mexer

| Pasta | Conteúdo |
|---|---|
| `index.html`, `assets/` | A página, em HTML, CSS e JavaScript puros |
| `data/` | Dados brutos, dados limpos e o script de limpeza |
| `analysis/` | Análise, relatório e palpites |
| `tools/` | Gera `assets/dados.js` a partir dos dados e dos palpites |

Depois de mudar dados ou palpites, revise `tools/textos.en.json` e rode `python tools/gerar_site.py` (Python 3.9+, sem bibliotecas). A data, o prazo e o prêmio da próxima Virada ficam no início de `assets/app.js`.

Projeto pessoal, sem ligação com a Caixa. Jogue com responsabilidade; apostas só para maiores de 18 anos.
