# Maharashtra — School Dropout Vulnerability Assessment

Interactive single-page editorial dashboard analyzing area-level socioeconomic dropout vulnerability across **27,665 Gram Panchayats**, **351 blocks**, and **34 districts** in Maharashtra.

## Folder Structure

- `dashboard/` — Self-contained static web application (`index.html`, `css/`, `js/`, `data/`, and `data/weights.html`).
- `data_secc/` — Full SECC 2011 and Census 2011 CSV package (`SECC_*.csv`) and background documentation (`SECC_Data_Context.txt`).
- `data_extra/` — Supplemental MGNREGA and cropping-pattern CSV datasets (`MGNREGA_by_GP_Maharashtra.csv`, `Crops_by_District_Maharashtra.csv`).
- `data_udise/` — Multi-year UDISE school, enrolment, teacher, and facility archives (`2018-19` to `2025-26`).
- `reference/` — Preserved earlier dashboard prototype (`secc dashboard v2/`), kept unchanged for reference.

## Highlights & Control Totals

All headline metrics are computed directly from `dashboard/data/SECC_GP_Ranking.csv`:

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
7. **07 Risk profiling across regions** — Horizontal 100% stacked risk bands by region, top/bottom decile risk comparison, and highest-risk districts
8. **08 District × driver heatmap & top blocks** — Sortable 34-district purple matrix + Top 15 blocks by count of Top-priority GPs
9. **09 Correlating vulnerability with dropout** — 4-quadrant 34-district Hardship vs Dropout Risk bubble scatter
10. **10 District index** — Searchable, filterable 34-district table (click any row to open the district drill-down side panel)
11. **11 All GPs** — Searchable, sortable 27,665-GP directory with column toggle and CSV export
12. **12 MGNREGA work demand** — Tier medians, 34-district bubble quadrant, and district MGNREGA summary table with CSV export
13. **13 Cropping pattern vs dropout risk** — Selectable crop-share scatter with Spearman $\rho$ & district crop-mix bars
14. **14 Method and sources** — Scoring methodology, parameters from `SECC_Method.csv` / `SECC_Weights.csv`, and **Try different weights →** ([`dashboard/data/weights.html`](dashboard/data/weights.html))

## Bundled Dashboard Datasets (`dashboard/data/`)

- `SECC_GP_Ranking.csv` — Primary ranked GP dataset
- `SECC_District_Summary.csv` — District validation totals
- `SECC_Calc_GP.csv` — SC/ST shares, Guess A/B, and raw scores
- `MGNREGA_by_GP_Maharashtra.csv` — GP-level MGNREGA averages (2014–15 to 2024–25)
- `Crops_by_District_Maharashtra.csv` — District crop-area shares (avg 2020–23)
- `SECC_Method.csv`, `SECC_Weights.csv` — Methodology definitions and weights
- `geo.js`, `data.js`, `factors.js`, `maharashtra_villages.csv`, `d3.v7.min.js`, `weights.html` — D3 map boundaries, GP coordinates, 7-sign z-scores, and live sensitivity simulator

## Running Locally

Because browsers restrict `fetch('./data/*.csv')` over `file://`, serve the project root over HTTP:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000/dashboard/` in your browser (or serve inside `dashboard/` at `http://localhost:8000`). Compatible with static hosting such as GitHub Pages.
