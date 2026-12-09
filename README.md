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

1. **01 Overview** — 400-square animated unit matrix (`All GPs`, `Region`, `Priority`, `Child scale`)
2. **02 Key numbers** — Headline statewide totals
3. **03 Geographic distribution of tiers** — 100% stacked region bar chart + sortable summary table
4. **04 Drivers of priority** — Tier medians dumbbell dot plot (`Social rank`, `Hardship rank`, `Likely dropout %`)
5. **05 Risk profiling across regions** — Low (`<35%`), Moderate (`35–50%`), High (`>50%`) dropout bands with region filters
6. **06 Decile trend** — Average Likely dropout % across Priority-score deciles
7. **07 Children at risk by region** — Top-priority vs Other GPs (`Absolute` / `Share of total`)
8. **08 District × driver heatmap** — Sortable 34-district matrix with single purple intensity scale
9. **09 Distribution check** — 100-cell tier waffle + min/IQR/median/max horizontal bars
10. **10 Correlating vulnerability with dropout** — 34-district Hardship vs Risk rate scatter with OLS trend & $R^2$
11. **11 District index table** — Searchable, filterable, sortable district table with CSV export
12. **12 MGNREGA work demand** — Tier medians, 27,466-GP Canvas scatter with spatial hover tooltips, and district CSV export
13. **13 Cropping pattern vs dropout risk** — Selectable crop-share scatter with Spearman $\rho$ & district crop-mix bars
14. **14 Method and sources** — Scoring methodology and parameters from `SECC_Method.csv` and `SECC_Weights.csv`

## Bundled Datasets (`data/`)

- `SECC_GP_Ranking.csv` — Primary ranked GP dataset
- `SECC_District_Summary.csv` — District validation totals
- `SECC_Calc_GP.csv` — SC/ST shares, Guess A/B, and raw scores
- `MGNREGA_by_GP_Maharashtra.csv` — GP-level MGNREGA averages (2014–15 to 2024–25)
- `Crops_by_District_Maharashtra.csv` — District crop-area shares (avg 2020–23)
- `SECC_Method.csv`, `SECC_Weights.csv` — Methodology definitions and weights

## Running Locally

Because browsers restrict `fetch('./data/*.csv')` over `file://`, serve the repository over HTTP:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser. Compatible with static hosting such as GitHub Pages.
