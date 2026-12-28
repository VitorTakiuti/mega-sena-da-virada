[English version](REPORT.en.md)

# Análise da Mega-Sena e palpites para a Virada (concurso 3100)

Feita em 28/12/2026 com os 880 concursos validados (2220 a 3099).

**Conclusão:** nenhum modelo previu as dezenas melhor que o acaso. O que os dados mostram com clareza é quais dezenas os apostadores marcam mais. Isso não muda a chance de ganhar, mas pode mudar com quantas pessoas o prêmio é dividido.

## Palpites

| Jogo | Dezenas | Critério |
|---|---|---|
| **Menos dividido (minha escolha)** | 01 30 31 39 50 55 | Combinação pouco popular no conjunto |
| Menos dividido 2 | 15 20 40 41 52 58 | Idem, sem repetir o anterior |
| Escolha do modelo | 13 16 19 26 50 58 | Maiores notas da floresta aleatória |
| Mais sorteadas | 10 14 30 37 38 46 | Maior frequência em 7 anos |
| Mais atrasadas | 15 26 45 52 55 56 | Mais concursos sem sair |
| Equilibrado | 07 19 26 35 46 58 | Uma por faixa de dez, 3 pares e 3 ímpares |

A 01 e a 15 têm popularidade média; o que é pouco popular é a combinação inteira. Na "Escolha do modelo", pequenas mudanças no treino trocam parte das dezenas (a 10 costuma entrar no lugar da 16). Em "Mais sorteadas", cinco dezenas empataram com 101 saídas; o desempate deu mais peso aos sorteios recentes.

Cada jogo tem a mesma chance de fazer a sena: 1 em 50.063.860.

## Existe padrão nos sorteios?

Dez testes compararam os resultados com 5.000 históricos simulados de uma loteria justa: frequência, duplas, repetições, soma, pares, consecutivos e estabilidade. Nenhum fugiu do acaso.

O mais próximo foi a frequência das dezenas (p = 0,06; com a correção por fazer dez testes, 0,60). As dez mais sorteadas dos 7 anos saíram em 11,7% dos concursos nesse período, mas em 10,1% dos 2.219 anteriores, contra 10% esperados.

## Os modelos preveem?

Cada modelo só viu sorteios anteriores ao previsto. Os 300 primeiros concursos serviram de aquecimento, os 300 seguintes para escolher o modelo e os 280 finais para o teste. O acaso dá 0,600 acerto por jogo; no teste, valores entre 0,518 e 0,682 são compatíveis com ele.

| Estratégia | Escolha | Teste final |
|---|---|---|
| Floresta aleatória (escolhida) | 0,703 | 0,589 |
| Quentes recentes (peso maior aos últimos) | 0,650 | 0,593 |
| Quentes nos últimos 30 | 0,623 | 0,600 |
| Regressão logística | 0,617 | 0,529 |
| Mais sorteadas | 0,593 | 0,571 |
| Rede neural | 0,590 | 0,604 |
| Gradient boosting | 0,583 | 0,593 |
| Conjunto dos quatro modelos | 0,583 | 0,607 |
| Coocorrência | 0,580 | 0,593 |
| Menos sorteadas | 0,570 | 0,589 |
| Mais atrasadas | 0,547 | 0,568 |

A floresta aleatória parecia boa na escolha (0,703) e caiu para o nível do acaso no teste. É o efeito de escolher o melhor entre 11.

O teste funciona quando há algo a achar: numa loteria simulada com seis dezenas 50% mais prováveis, o mesmo procedimento marcou 0,782. Vieses bem menores que esse poderiam passar despercebidos.

## O que os apostadores marcam

Comparamos os ganhadores da quadra com o número de apostas vendidas em cada concurso.

- **Mais marcadas:** 13, 05, 07, 03, 17, 10, 09 e 04. São números baixos, o que combina com datas de aniversário.
- **Menos marcadas:** 50, 40, 41, 30, 31, 51, 52 e 39.
- **Teste em 279 concursos novos:** o modelo explicou 74% da variação. Os resultados previstos como menos populares tiveram 31% menos ganhadores que a média; os mais populares, 44% mais.
- **Nas 7 Viradas**, não usadas no ajuste, a correlação entre previsto e observado foi 0,84.

**Limite:** o efeito está comprovado para a quadra. Para a sena, há poucos ganhadores e o resultado é inconclusivo (expoente 0,48, erro padrão 0,57).

## Para refazer

`pip install numpy scipy pandas scikit-learn`, depois `python analysis/analisar.py` (cerca de 1 minuto) e `python analysis/gerar_palpites.py`. Os números completos ficam em `resultados.json`. Depois, revise `tools/textos.en.json` e rode `python tools/gerar_site.py` para atualizar a página.
