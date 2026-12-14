#!/usr/bin/env python3
"""Build district rain-fed farm-land shares from the read-only raw SECC GP CSV.

Group by site_district, using the dashboard's district spellings. Exclude
GP rows where land_unirrigated_ha + land_irrigated_ha exceeds 20,000 ha.
District share = 100 * sum(unirrigated) / sum(unirrigated + irrigated).
land_other_irrigated_ha is not part of this calculation. Zero-area rows
are retained; no existing source or output file is overwritten.

Example, rebuilding to a new file:
    python scripts/build_secc_district_rainfed_land.py --output /tmp/rainfed.csv
"""

import argparse
import csv
from decimal import Decimal
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    root = args.root.resolve()
    output = (args.output or root / 'dashboard/data/SECC_District_Rainfed_Land.csv').resolve()
    if output.exists():
        parser.error('Refusing to overwrite an existing file; choose a new --output path.')
    source = root / 'data_secc/SECC_Raw_GP.csv'
    with (root / 'dashboard/data/SECC_District_Summary.csv').open(encoding='utf-8-sig', newline='') as handle:
        districts = [row['District'].strip().upper() for row in csv.DictReader(handle)]
    if len(districts) != 34 or len(set(districts)) != 34:
        raise ValueError('Expected the dashboard\'s 34 distinct districts.')
    totals = {name: {'unirrigated': Decimal(0), 'irrigated': Decimal(0),
                     'rows': 0, 'included': 0, 'skipped': 0} for name in districts}
    with source.open(encoding='utf-8-sig', newline='') as handle:
        for row in csv.DictReader(handle):
            district = row['site_district'].strip().upper()
            if district not in totals:
                raise ValueError(f'Unmapped site_district: {district!r}')
            total = totals[district]
            total['rows'] += 1
            unirrigated = Decimal(row['land_unirrigated_ha'])
            irrigated = Decimal(row['land_irrigated_ha'])
            if not unirrigated.is_finite() or not irrigated.is_finite() or min(unirrigated, irrigated) < 0:
                raise ValueError(f'Invalid land area: {district}, GP {row["gp_code"]}')
            if unirrigated + irrigated > Decimal(20000):
                total['skipped'] += 1
                continue
            total['unirrigated'] += unirrigated
            total['irrigated'] += irrigated
            total['included'] += 1
    rows = []
    for district in districts:
        total = totals[district]
        area = total['unirrigated'] + total['irrigated']
        if area <= 0:
            raise ValueError(f'No valid farm-land denominator for {district}')
        rows.append({
            'district': district,
            'land_unirrigated_ha': str(total['unirrigated']),
            'land_irrigated_ha': str(total['irrigated']),
            'total_farm_land_ha': str(area),
            'rainfed_pct': f'{100 * total["unirrigated"] / area:.12f}',
            'gp_rows_total': total['rows'],
            'gp_rows_included': total['included'],
            'gp_rows_skipped_over_20000_ha': total['skipped'],
        })
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open('x', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]), lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    print(f'Wrote {output}: {len(rows)} districts; '
          f'{sum(row["gp_rows_skipped_over_20000_ha"] for row in rows)} GP rows excluded.')


if __name__ == '__main__':
    main()
