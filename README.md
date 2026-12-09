# Maharashtra — School Dropout Vulnerability Assessment

Interactive single-page editorial dashboard analyzing area-level socioeconomic dropout vulnerability across **27,665 Gram Panchayats**, **351 blocks**, and **34 districts** in Maharashtra.

## Highlights & Control Totals

All headline metrics are computed directly from `data/SECC_GP_Ranking.csv`:

- **GPs ranked:** 27,665 (across 34 districts and 351 blocks; 55 small GPs with `< 100` school-goers are unranked)
- **Children aged 6–15:** 1,16,02,940
- **Estimated children at risk:** 49,52,477 (42.7%)
- **Priority tiers:** 5,517 Top priority · 16,631 Middle · 5,517 Low priority
- **MGNREGA matched GPs:** 27,466 of 27,665

## Dashboard Sections

1. **01 Overview** — 400-square animated unit matrix (`1 square ≈ 29,000 children`: `All children`, `At risk`, `In Top GPs`, `By region`, `Top 5 districts`)
2. **02 Where are the priority GPs?** — Interactive D3 Mercator map (`27,132` mapped GPs over district & block outlines, zoom/pan, `All` / `Top priority only` / `By district` toggles, hover tooltips & clickable GP side panel)
3. **03 Start here: the 10 GPs to visit first** — Top 10 ranked GPs statewide or per district (click any row for full GP calculation panel)
4. **04 Key numbers** — Headline statewide totals
5. **05 Geographic distribution of tiers** — 100% stacked region bar chart + sortable summary table
6. **06 What a Top-priority GP looks like** — Paired horizontal median bars comparing Top vs Low (plus optional Middle) across 9 indicators with regional filters and dynamic gap headline
7. **07 Risk profiling across regions** — Low (`<35%`), Moderate (`35–50%`), High (`>50%`) dropout bands with region filters
8. **08 Decile trend** — Average Likely dropout % across Priority-score deciles
9. **09 Children at risk by region** — Top-priority vs Other GPs (`Absolute` / `Share of total`)
10. **10 District × driver heatmap & top blocks** — Sortable 34-district purple matrix + Top 15 blocks by count of Top-priority GPs
11. **11 Distribution check** — 100-cell tier waffle + min/IQR/median/max horizontal bars
12. **12 Correlating vulnerability with dropout** — 34-district Hardship vs Risk rate scatter with OLS trend & $R^2$
13. **13 District index & Find a GP** — Searchable, filterable district table + 27,665-GP lookup (click any row to open the GP detail side panel)
14. **14 MGNREGA work demand** — Tier medians, 27,466-GP Canvas scatter with spatial hover tooltips, and district CSV export
15. **15 Cropping pattern vs dropout risk** — Selectable crop-share scatter with Spearman $\rho$ & district crop-mix bars
16. **16 Method and sources** — Scoring methodology, parameters from `SECC_Method.csv` / `SECC_Weights.csv`, and **Try different weights →** ([`data/weights.html`](data/weights.html))

## Bundled Datasets (`data/`)

- `SECC_GP_Ranking.csv` — Primary ranked GP dataset
- `SECC_District_Summary.csv` — District validation totals
- `SECC_Calc_GP.csv` — SC/ST shares, Guess A/B, and raw scores
- `MGNREGA_by_GP_Maharashtra.csv` — GP-level MGNREGA averages (2014–15 to 2024–25)
- `Crops_by_District_Maharashtra.csv` — District crop-area shares (avg 2020–23)
- `SECC_Method.csv`, `SECC_Weights.csv` — Methodology definitions and weights
- `geo.js`, `data.js`, `factors.js`, `maharashtra_villages.csv`, `d3.v7.min.js`, `weights.html` — D3 map boundaries, GP coordinates, 7-sign z-scores, and live sensitivity simulator

## Running Locally

Because browsers restrict `fetch('./data/*.csv')` over `file://`, serve the repository over HTTP:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser. Compatible with static hosting such as GitHub Pages.
