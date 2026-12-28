# Mega-Sena da Virada

[Português](README.md) | **English**

Results from the last 7 years of Mega-Sena, Brazil's biggest lottery, with number statistics, picks for the 2026 New Year's draw (Mega da Virada) and a bet checker. It runs in the browser, in Portuguese and English, with nothing to install and no internet needed once downloaded.

![Home screen](docs/home.png)

> **A pick is not a prediction.** Every draw is random and independent of the ones before it. No analysis improves your odds: a 6-number bet always has a 1 in 50,063,860 chance of hitting the jackpot.

## How to use it on any computer

1. On this GitHub page, click **Code**, then **Download ZIP**.
2. Extract the ZIP: on Windows, right-click it and choose **Extract All**.
3. In the extracted folder, open **index.html**.

To switch languages, use the **PT** and **EN** buttons at the top.

If GitHub Pages is on for this repository (**Settings → Pages → Deploy from a branch → main**), the program also opens straight from a link, on a computer or phone.

## What's inside

| Screen | What it shows |
|---|---|
| Home | Latest result and every New Year's draw since 2019 |
| Results | 880 draws, with filters by year, type and numbers |
| Numbers | How often each number came up and how long since it last did |
| Picks | Six bets, each with the criterion behind it |
| My bet | Build a bet and see how it would have done in the past |
| Data | Sources and validation notes |

The data runs from draw 2220 (Dec 31, 2019) to 3099 (Dec 15, 2026) and **does not update by itself**. It originates from Caixa, the state bank that runs the lottery; see [the sources](data/raw/FONTES.md) and [the validation](data/clean/VALIDACAO.md) (both in Portuguese).

The analysis compared 11 strategies and none beat chance. Details are in the [report](analysis/REPORT.en.md).

## For developers

| Folder | Contents |
|---|---|
| `index.html`, `assets/` | The page, in plain HTML, CSS and JavaScript |
| `data/` | Raw data, clean data and the cleaning script |
| `analysis/` | Analysis, report and picks |
| `tools/` | Builds `assets/dados.js` from the data and the picks |

After changing data or picks, review `tools/textos.en.json` and run `python tools/gerar_site.py` (Python 3.9+, no libraries). The next New Year's draw date, deadline and prize are at the top of `assets/app.js`.

Personal project, not affiliated with Caixa. Please play responsibly; betting is for adults aged 18 and over.
