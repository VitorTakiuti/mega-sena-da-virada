# Relatório de validação dos dados da Mega-Sena

Feito em 28/12/2026. Resultado: **880 concursos aprovados**, do 2220 (31/12/2019) ao 3099 (15/12/2026). Nenhum valor precisou ser corrigido.

## O que foi conferido

| Conferência | Alcance | Problemas |
|---|---|---|
| Concursos sem lacuna, repetição ou data fora de ordem | 880 | 0 |
| Seis dezenas distintas, de 1 a 60, iguais à ordem do sorteio | 880 | 0 |
| Ganhadores, prêmios, acumulado e cidades coerentes entre si | 880 | 0 |
| Segunda fonte (data, dezenas, ganhadores da sena e prêmios) | 880 | 0 |
| Planilha oficial (data, dezenas, ganhadores, prêmios e arrecadação) | 872 (até o 3091) | 0 |
| Dezenas das 7 Viradas em NSC Total e Só Matemática | 7 | 0 |
| Dezenas em notícias, por amostra: concursos 2270, 2375, 2552, 2595, 2769, 2887 e 3099 | 7 | 0 |

## Casos fora do padrão, investigados

- **Bordas do período:** o concurso 2219 foi em 21/12/2019, então não houve sorteio entre 28 e 30/12/2019 ([O Povo](https://www.opovo.com.br/noticias/economia/loteria/2019/12/31/amp/resultado-mega-da-virada-2019-concurso-2220-mega-sena-31-dezembro-12.html)). Os sorteios regulares estão suspensos desde 16/12/2026, então o 3099 é o último antes da Virada ([Portal Terra da Luz](https://portalterradaluz.com.br/economia-negocios/loterias-caixa-suspende-sorteios-da-mega-sena-ate-a-mega-da-virada/)).
- **Concurso 2720 (04/05/2024):** 2.967 quinas, muito acima do comum, com prêmio de só R$ 1.878,49. É real: [IstoÉ Dinheiro](https://istoedinheiro.com.br/mega-sena-acumula-e-proximo-sorteio-pode-pagar-r-37-milhoes) publicou os mesmos números.
- **26 a 30/10/2026:** cinco sorteios em dias seguidos (3075 a 3079). Datas e dezenas também aparecem no [Loteria Plus](https://loteriaplus.com.br/mega-sena/resultados/2026/10).
- **Virada 2025 (2955):** sorteada em 01/01/2026 e marcada como edição de 2025.
- **3010 (24/05/2026):** especial de 30 anos, não marcado como Virada.

## Limite

As bases completas têm a Caixa como origem comum. As notícias foram conferidas só na amostra acima, e muitas também reproduzem a Caixa. Um erro publicado pela própria Caixa poderia passar.

Para refazer a limpeza: `python data/limpar_dados.py`.
