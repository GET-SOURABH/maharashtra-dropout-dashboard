# Maharashtra — School Dropout Vulnerability Dashboard

Static, single-page editorial dashboard built with HTML, CSS, vanilla JavaScript, and D3 (`d3.v7.min.js`), bundling all required CSV and GeoJSON datasets locally with no API keys or upload step.

## Folder Structure

- `dashboard/` — Self-contained dashboard app (`index.html`, `css/`, `js/`, `data/`, including `weights.html` and D3).
- `data_secc/` — Full SECC & Census 2011 source tables (`SECC_GP_Ranking.csv`, `SECC_District_Summary.csv`, `SECC_Calc_GP.csv`, `SECC_Input_GP.csv`, `SECC_Input_Village.csv`, `SECC_Raw_*.csv`, `SECC_Method.csv`, `SECC_Weights.csv`, `SECC_Start_Here.csv`, `SECC_Data_Context.txt`).
- `data_extra/` — Supplementary MGNREGA and district crop aggregates (`MGNREGA_by_GP_Maharashtra.csv`, `Crops_by_District_Maharashtra.csv`), plus raw source files when present locally (ignored by Git when over size limits).
- `data_udise/` — Raw UDISE+ zip archives for 2018-19 to 2025-26 (kept local, ignored by Git).
- `reference/` — Original v2 reference dashboard files kept unmodified (ignored by Git).

## Dashboard Sections (01–16)

1. **01 · Overview** — 400-square unit matrix of Maharashtra's children aged 6–15 (`All children`, `At risk`, `In High GPs`, `By region`, `Top 5 districts`) and 4 key SECC headline totals.
2. **02 · Priority map** — Interactive D3 map of Maharashtra's 34 districts, 351 blocks, and Gram Panchayats coloured by within-district vulnerability tier (`High` `#D64545`, `Medium` `#E8B931`, `Low` `#3BA272`), opening the slide-in working panel on click.
3. **03 · First 10 GPs** — Top 10 GPs statewide (27,610 ranked; 55 small GPs unranked) or within a selected district.
4. **04 · What a high-vulnerability GP looks like** — Pooled household, demographic, farm, and dropout comparisons across High / Medium / Low vulnerability GPs.
5. **05 · Risk profiling** — Regional and district concentration of high-risk (`>50%`), moderate (`35–50%`), and low (`<35%`) likely-dropout bands.
6. **06 · Hardship vs dropout** — Four-quadrant bubble scatter of district average hardship score vs risk rate %.
7. **07 · District index** — Searchable, sortable 34-district heatmap table (clicking a row opens a district panel and filters the top-block chart below).
8. **08 · All GPs** — Full searchable/filterable table of all 27,665 Gram Panchayats with column toggle and CSV export.
9. **09 · MGNREGA work demand** — GP-matched MGNREGA work uptake (27,466 / 27,665 GPs, 2014–25 averages) by vulnerability tier and district gap quadrant.
10. **10 · Cropping pattern** — District crop-mix shares (2020–23 averages) compared against SECC risk rate %.
11. **11 · Method and sources** — SECC 2011 social/hardship methodology, interactive weights simulator (`weights.html`), and UDISE+ panel notes.
12. **12 · Children lost 2018–25** — Annual rural same-school transition loss (`Children lost between classes (%)`) from `UDISE_District_Year_v2.csv`, split by school stage (`Overall`, `Primary`, `Upper primary`, `Secondary`) and district, marking COVID closures (`2020-21`–`2021-22`), the `2021-22` deduplication data break, and `2018-19*` (no repeaters).
13. **13 · Did SECC 2011 predict it?** — Yearly UDISE children lost across SECC High / Medium / Low GP tiers (`UDISE_Tier_Year_v2.csv`) and a 34-district SECC vs UDISE rank slope chart.
14. **14 · Enrolment vs loss** — Dual-axis comparison of indexed rural Classes 1–10 enrolment (`2018-19 = 100` through `2025-26`) vs annual children lost (`2018-19` to `2024-25`).
15. **15 · MGNREGA yearly** — Yearly `% of households (2011 count) given work` (`MGNREGA_District_Year.csv`, `2018-19` to `2024-25`) paired with UDISE loss and a 2018–23 (excluding `2021-22`) district scatter.
16. **16 · Crops yearly** — Yearly crop area shares (`Crops_District_Year.csv`: Cotton, Sugarcane, Cereals, Pulses, Oilseeds, `2018-19` to `2022-23`) paired with UDISE loss and a 2018–23 (excluding `2021-22`) district scatter.

## New Yearly CSV Files in `dashboard/data/`

- `UDISE_District_Year_v2.csv` — Same-school rural panel (`2018-19`–`2025-26`) aggregated to the 34 SECC districts (`enrolment`, `panel_schools`, `panel_enrolment`, stage & overall `children_lost_pct_*`, `data_break`, `method`).
- `UDISE_Tier_Year_v2.csv` — Same-school rural panel pooled into SECC High / Medium / Low vulnerability GP tiers.
- `UDISE_District_Mapping_v2.csv` — Mapping of UDISE district strings to the 34 SECC districts (Mumbai & Mumbai Suburban excluded).
- `MGNREGA_District_Year.csv` — Maharashtra rural district × year MGNREGA employment (`2018-19`–`2024-25`).
- `Crops_District_Year.csv` — Maharashtra district × year crop area shares (`2018-19`–`2022-23`, with `Cotton(Lint)` matched case-insensitively under Cotton).

## Running Locally

From the repository root:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/dashboard/`. Control-total checks log `PASS`/`FAIL` in the browser console and appear under `Control panel` -> `Control Totals Audit`.
