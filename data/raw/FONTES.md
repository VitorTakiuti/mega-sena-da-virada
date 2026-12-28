# Fontes dos dados brutos da Mega-Sena

Coleta em 28/12/2026. Período: 28/12/2019 a 28/12/2026.
Cobertura: 880 concursos, do 2220 (31/12/2019) ao 3099 (15/12/2026), sem lacunas.
O concurso 3100 é a próxima Mega da Virada; a Caixa informa a data 01/01/2027.

## Arquivos

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `caixa_api_megasena_2220-3099.jsonl` | **Principal.** Um JSON por concurso, no formato da API da Caixa | Ver "Como foi obtido" |
| `caixa_planilha_oficial_1-3091.xlsx` (usada na conferência; não incluída aqui) | Planilha "Download de resultados" da Caixa, concursos 1 a 3091 | Cópia em github.com/JacAbreu/independent-events-simulation |
| `fonte2_loteriascaixa-api_1-3099.csv` | **Segunda fonte**, concursos 1 a 3099 | github.com/silviosolano/dadosdamega, que usa a API comunitária loteriascaixa-api |

## Como foi obtido o arquivo principal

O ambiente de trabalho não acessa os sites da Caixa, então a consulta foi feita por um navegador comum.
1. Os 880 concursos foram consultados ao vivo em `https://servicebus2.caixa.gov.br/portaldeloterias/api/megasena/{concurso}` por esse navegador.
2. O arquivo foi montado com uma cópia pública das respostas dessa API (`ordem_sorteio.jsonl`, repositório JacAbreu, até o 3096). Os concursos 3097 a 3099 foram transcritos da resposta ao vivo.
3. O SHA-256 calculado sobre os dados ao vivo e sobre o arquivo é idêntico nos 880 concursos. Campos cobertos: número, data, dezenas, ordem do sorteio, indicador especial, ganhadores, prêmios, arrecadação, estimativa, acumulado, local, observação, próxima data e cidades ganhadoras.
   - Resultados e valores: `d545f5f55bace221b791734ec7383630d5110ede125ada34f60e048df8ae593a`
   - Local, observação e cidades: `f372f28293936ffdd1586137510284e443f3871fd8751f4df53d6fefb93548bf`

Campos fora dessa conferência: valores acumulados para final 0/5 e concurso especial, e campos auxiliares.
Nos concursos 3097 a 3099, `nomeTimeCoracaoMesSorte` (caracteres nulos na API) foi gravado vazio.

## Comparações de data e dezenas

| Comparado com | Concursos em comum | Divergências |
|---|---|---|
| Segunda fonte (loteriascaixa-api) | 880 | 0 |
| Planilha oficial | 872 (até o 3091) | 0 |
| github.com/marcosfland/mega_sena_estatistico | 880 | 0 |
| github.com/GabrielRossiSoares/megasena | 880 | 0 |

As 7 edições da Virada também batem com somatematica.com.br/megaVirada.php; as de 2019 a 2024 batem com correio24horas.com.br.

**Limite:** as bases completas são mantidas por pessoas diferentes, mas todas têm a Caixa como origem. Elas detectam erro de cópia, não um erro da própria Caixa.

## Atenção na limpeza

- Mega da Virada: 2220 (2019), 2330 (2020), 2440 (2021), 2550 (2022), 2670 (2023), 2810 (2024), 2955 (2025).
- O 2955 é a edição de 2025, mas a data oficial é 01/01/2026. Filtrar por 31/12 perde essa edição.
- O 3010 (24/05/2026) é o especial "Mega-Sena 30 Anos". Tem `indicadorConcursoEspecial = 2`, mas não é Virada.
- `d1` a `d6` estão em ordem crescente; `ordem_sorteio` traz a ordem real de saída.
- `ultimoConcurso` vem `true` em concursos antigos também; não usar.

## Fontes não acessadas diretamente pelo ambiente de trabalho

`servicebus2.caixa.gov.br`, `loterias.caixa.gov.br` e `loteriascaixa-api.herokuapp.com` (bloqueio de rede). Nenhum resultado foi preenchido de memória.
