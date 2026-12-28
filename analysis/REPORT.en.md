[Versão em português](RELATORIO.md)

# Mega-Sena analysis and picks for the New Year's draw (draw 3100)

Done on December 28, 2026 with the 880 validated draws (2220 to 3099).

**Conclusion:** no model predicted the numbers better than chance. What the data clearly shows is which numbers bettors mark most. That does not change the odds of winning, but it may change how many people share the prize.

## Picks

| Bet | Numbers | Criterion |
|---|---|---|
| **Least shared (my choice)** | 01 30 31 39 50 55 | Combination that is unpopular as a whole |
| Least shared 2 | 15 20 40 41 52 58 | Same, with no numbers from the previous pick |
| The model's choice | 13 16 19 26 50 58 | Highest random forest scores |
| Most drawn | 10 14 30 37 38 46 | Highest frequency in 7 years |
| Longest overdue | 15 26 45 52 55 56 | Most draws without coming up |
| Balanced | 07 19 26 35 46 58 | One per group of ten, 3 even and 3 odd |

Numbers 01 and 15 have average popularity; it is the whole combination that is unpopular. In "The model's choice", small changes in training swap some of the numbers (10 often comes in instead of 16). In "Most drawn", five numbers tied at 101 appearances; the tie-break gave more weight to recent draws.

Every bet has the same chance of hitting the jackpot: 1 in 50,063,860.

## Is there a pattern in the draws?

Ten tests compared the results with 5,000 simulated histories of a fair lottery: frequency, pairs, repeats, sum, even numbers, consecutive numbers and stability. None departed from chance.

The closest was number frequency (p = 0.06; 0.60 after correcting for running ten tests). The ten most drawn numbers of the 7 years came up in 11.7% of draws in that period, but in 10.1% of the 2,219 earlier ones, against 10% expected.

## Do the models predict?

Each model saw only draws earlier than the one being predicted. The first 300 draws were a warm-up, the next 300 were used to choose the model and the final 280 to test it. Chance gives 0.600 matches per bet; in the test, values between 0.518 and 0.682 are consistent with it.

| Strategy | Selection | Final test |
|---|---|---|
| Random forest (chosen) | 0.703 | 0.589 |
| Recently hot (more weight on the latest) | 0.650 | 0.593 |
| Hot in the last 30 | 0.623 | 0.600 |
| Logistic regression | 0.617 | 0.529 |
| Most drawn | 0.593 | 0.571 |
| Neural network | 0.590 | 0.604 |
| Gradient boosting | 0.583 | 0.593 |
| Ensemble of the four models | 0.583 | 0.607 |
| Co-occurrence | 0.580 | 0.593 |
| Least drawn | 0.570 | 0.589 |
| Longest overdue | 0.547 | 0.568 |

The random forest looked good in selection (0.703) and fell to chance level in the test. That is the effect of picking the best of 11.

The test does work when there is something to find: in a simulated lottery with six numbers 50% more likely, the same procedure scored 0.782. Much smaller biases could go unnoticed.

## What bettors mark

We compared the number of quadra (4-match) winners with the number of bets sold in each draw.

- **Most marked:** 13, 05, 07, 03, 17, 10, 09 and 04. These are low numbers, which fits with birthdays.
- **Least marked:** 50, 40, 41, 30, 31, 51, 52 and 39.
- **Test on 279 new draws:** the model explained 74% of the variation. Results predicted to be least popular had 31% fewer winners than average; the most popular, 44% more.
- **In the 7 New Year's draws**, not used for fitting, the correlation between predicted and observed was 0.84.

**Limit:** the effect is proven for the quadra. For the jackpot there are few winners and the result is inconclusive (exponent 0.48, standard error 0.57).

## To redo it

`pip install numpy scipy pandas scikit-learn`, then `python analysis/analisar.py` (about 1 minute) and `python analysis/gerar_palpites.py`. The full figures are in `resultados.json`. Then review `tools/textos.en.json` and run `python tools/gerar_site.py` to update the page.
