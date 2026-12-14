#!/usr/bin/env python3
"""Build Climate_District_Year.csv from IMD daily gridded archives.

Dependencies: imdlib==0.4.0, numpy, pandas, shapely>=2.
Downloads rain, Tmax and Tmin for 1991-2025 through imdlib; the raw cache
and audit files default to temporary storage outside the repository.

Example (rebuild to a new file without overwriting dashboard data):
    python scripts/build_climate_district_year.py --offline \
        --cache-dir /path/to/imd-cache --output /tmp/Climate_District_Year.csv

School years are June 1 through May 31, 2018-19 through 2024-25.
Use equally weighted IMD grid centres covered by each dashboard boundary.
If no valid grid centre is inside, use the valid centre nearest to the
district centroid (great-circle distance), separately for each variable.

The 1991-2020 normal is the sum of the 12 monthly rainfall normals, ordered
June-May. Each month's normal uses its observations from calendar years
1991-2020; this equals the mean of the 30 complete calendar-year totals.
Days above 40 C are counted AFTER averaging the district's daily Tmax.
No temporal interpolation is used. A missing district-day makes its
school-year metric unavailable rather than treating missing rainfall as 0.
Partly missing spatial samples are averaged over the available cells and
reported separately. Permanently unavailable grid cells are not averaged.
"""

import argparse
import csv
import gc
import hashlib
import json
import tempfile
from pathlib import Path

import imdlib as imd
import numpy as np
import pandas as pd
from imdlib.util import _missing
from shapely import intersects_xy, make_valid
from shapely.geometry import shape

REPO = Path(__file__).resolve().parents[1]
WORK = Path(tempfile.gettempdir()) / 'secc-imd-work'
CACHE = WORK / 'raw'
OUTPUT = REPO / 'dashboard/data/Climate_District_Year.csv'
VARIABLES = ('rain', 'tmax', 'tmin')
YEARS = range(2018, 2025)


def boundaries():
    text = (REPO / 'dashboard/data/geo.js').read_text()
    outlines = json.loads(text.split('window.GP_OUTLINES = ', 1)[1].strip().removesuffix(';'))
    expected = [r['District'] for r in csv.DictReader((REPO / 'dashboard/data/SECC_District_Summary.csv').open())]
    shapes = {}
    repairs = []
    for feature in outlines['districts']['features']:
        district = feature['properties']['district'].strip().upper()
        geom = shape(feature['geometry'])
        if not geom.is_valid:
            geom = make_valid(geom)
            repairs.append(district)
        assert geom.is_valid and not geom.is_empty, district
        assert district not in shapes
        shapes[district] = geom
    assert len(expected) == 34 and set(expected) == set(shapes)
    return expected, shapes, repairs


def read_year(var, year):
    obj = imd.load(var, year, cache_dir=CACHE, offline=True, progress=False)
    values = obj.data
    missing = _missing(values, var) | ~np.isfinite(values)
    values[missing] = np.nan
    dates = pd.date_range(f'{year}-01-01', f'{year}-12-31')
    assert values.shape == (len(dates), len(obj.lon_array), len(obj.lat_array))
    assert np.all(np.diff(obj.lon_array) > 0) and np.all(np.diff(obj.lat_array) > 0)
    return obj, values, dates


def select_cells(var, districts, shapes):
    obj, values, _ = read_year(var, 2018)
    lon, lat = np.meshgrid(obj.lon_array, obj.lat_array, indexing='ij')
    # Fixed reference footprint: any non-missing observation in 2018;
    # all-zero rainfall cells are IMD's ocean/outside-domain cells.
    valid = np.isfinite(values).any(axis=0)
    if var == 'rain':
        valid &= (np.isfinite(values) & (values != 0)).any(axis=0)
    assert valid.any()
    cells, meta = {}, {}
    for district in districts:
        geom = shapes[district]
        inside = intersects_xy(geom, lon, lat)
        selected = inside & valid
        nearest = not selected.any()
        reason = ''
        chosen_lon = chosen_lat = ''
        if nearest:
            # Haversine distance to the geometric centroid, with invalid
            # ocean/domain cells excluded before finding the minimum.
            x0, y0 = np.deg2rad([geom.centroid.x, geom.centroid.y])
            x, y = np.deg2rad(lon), np.deg2rad(lat)
            a = np.sin((y-y0)/2)**2 + np.cos(y0)*np.cos(y)*np.sin((x-x0)/2)**2
            a[~valid] = np.inf
            i, j = np.unravel_index(np.argmin(a), a.shape)
            selected[i, j] = True
            chosen_lon, chosen_lat = float(lon[i, j]), float(lat[i, j])
            reason = 'no_grid_centre_inside' if not inside.any() else 'no_valid_grid_centre_inside'
        ii, jj = np.where(selected)
        assert len(ii) > 0
        assert nearest or np.all(inside[ii, jj])
        cells[district] = (ii, jj)
        meta[district] = {
            'cells_inside': int(inside.sum()),
            'valid_cells_inside': int((inside & valid).sum()),
            'cells_used': len(ii),
            'nearest_cell': int(nearest),
            'nearest_reason': reason,
            'fallback_lon': chosen_lon,
            'fallback_lat': chosen_lat,
            'used_lon_lat': [[float(lon[i,j]),float(lat[i,j])] for i,j in zip(ii,jj)],
        }
    del obj, values
    gc.collect()
    return cells, meta


def daily_districts(var, years, districts, cells):
    daily, partial, missing_cell = [], [], []
    for year in years:
        obj, values, dates = read_year(var, year)
        means = np.full((len(dates), len(districts)), np.nan)
        partial_days = np.zeros(means.shape, dtype=int)
        missing_cells = np.zeros(means.shape, dtype=int)
        for col, district in enumerate(districts):
            ii, jj = cells[district]
            selected = values[:, ii, jj]
            counts = np.isfinite(selected).sum(axis=1)
            means[:, col] = np.divide(np.nansum(selected, axis=1), counts,
                                     out=np.full(len(dates), np.nan), where=counts>0)
            partial_days[:, col] = (counts>0) & (counts<len(ii))
            missing_cells[:, col] = len(ii)-counts
        daily.append(pd.DataFrame(means, index=dates, columns=districts))
        partial.append(pd.DataFrame(partial_days, index=dates, columns=districts))
        missing_cell.append(pd.DataFrame(missing_cells, index=dates, columns=districts))
        del obj, values
        gc.collect()
        print(f'Processed {var} {year}', flush=True)
    return pd.concat(daily), pd.concat(partial), pd.concat(missing_cell)


def rounded(value, decimals=2):
    return '' if not np.isfinite(value) else round(float(value), decimals)


def main():
    global REPO, WORK, CACHE, OUTPUT
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=REPO)
    parser.add_argument('--work-dir', type=Path, default=WORK,
                        help='Temporary daily district series and audit reports')
    parser.add_argument('--cache-dir', type=Path,
                        help='Raw IMD cache (default: <work-dir>/raw)')
    parser.add_argument('--output', type=Path,
                        help='New output CSV; existing files are never overwritten')
    parser.add_argument('--offline', action='store_true',
                        help='Use an already complete IMD cache without downloading')
    parser.add_argument('--parallel', type=int, default=4,
                        help='Number of concurrent IMD downloads per variable')
    args = parser.parse_args()
    REPO = args.root.resolve()
    WORK = args.work_dir.resolve()
    CACHE = (args.cache_dir or WORK / 'raw').resolve()
    OUTPUT = (args.output or REPO / 'dashboard/data/Climate_District_Year.csv').resolve()
    if OUTPUT.exists():
        parser.error('Refusing to overwrite an existing data file; use --output with a new path.')
    if CACHE.is_relative_to(REPO) or WORK.is_relative_to(REPO):
        parser.error('Keep --cache-dir and --work-dir outside the repository so raw downloads and intermediates stay untracked.')
    if args.parallel < 1:
        parser.error('--parallel must be at least 1.')
    WORK.mkdir(parents=True, exist_ok=True)
    districts, shapes, repairs = boundaries()
    metadata, series, partial, missing_cells = {}, {}, {}, {}
    for var in VARIABLES:
        # Download all requested archives (or validate the offline cache),
        # including temperature even though only rainfall needs a normal.
        archive = imd.load(var, 1991, 2025, cache_dir=CACHE,
                           offline=args.offline, progress=not args.offline,
                           parallel=args.parallel)
        del archive
        cells, metadata[var] = select_cells(var, districts, shapes)
        years = range(1991, 2026) if var=='rain' else range(2018, 2026)
        series[var], partial[var], missing_cells[var] = daily_districts(var, years, districts, cells)
        series[var].to_csv(WORK / f'{var}_daily_districts.csv')

    normal_daily = series['rain'].loc['1991-01-01':'2020-12-31']
    normal_missing = normal_daily.isna().groupby(normal_daily.index.year).sum()
    normal_annual = normal_daily.groupby(normal_daily.index.year).sum(min_count=365)
    normal_annual = normal_annual.mask(normal_missing>0)
    complete_normal_years = normal_annual.notna().sum()
    normals = normal_annual.mean().where(complete_normal_years==30)
    # Independent monthly-normal check: same 30 calendar years for every month.
    month_totals = normal_daily.resample('MS').sum(min_count=28)
    month_bad = normal_daily.isna().resample('MS').sum()>0
    month_normals = month_totals.mask(month_bad).groupby(month_totals.index.month).mean()
    monthly_sum = month_normals.loc[[6,7,8,9,10,11,12,1,2,3,4,5]].sum().where(complete_normal_years==30)
    assert np.allclose(normals, monthly_sum, equal_nan=True)

    result = []
    for start in YEARS:
        first, last = f'{start}-06-01', f'{start+1}-05-31'
        expected_days = len(pd.date_range(first, last))
        for district in districts:
            yearly = {var:series[var].loc[first:last,district] for var in VARIABLES}
            missing = {var:int(values.isna().sum()) for var,values in yearly.items()}
            assert all(len(values)==expected_days for values in yearly.values())
            rain = yearly['rain'].sum() if missing['rain']==0 else np.nan
            tmax = yearly['tmax'].mean() if missing['tmax']==0 else np.nan
            tmin = yearly['tmin'].mean() if missing['tmin']==0 else np.nan
            hot_days = int((yearly['tmax']>40).sum()) if missing['tmax']==0 else ''
            normal = normals[district]
            departure = 100*(rain-normal)/normal if np.isfinite(normal) and normal>0 else np.nan
            row = {
                'district':district,
                'year':f'{start}-{str(start+1)[2:]}',
                'period_start':first,
                'period_end':last,
                'days_expected':expected_days,
                'rainfall_mm':rounded(rain),
                'rainfall_normal_1991_2020_mm':rounded(normal),
                'rainfall_departure_pct':rounded(departure),
                'tmax_mean_c':rounded(tmax),
                'tmin_mean_c':rounded(tmin),
                'days_above_40c':hot_days,
            }
            for var in VARIABLES:
                info = metadata[var][district]
                for key in ['cells_inside','valid_cells_inside','cells_used','nearest_cell','nearest_reason','fallback_lon','fallback_lat']:
                    row[f'{var}_{key}'] = info[key]
                row[f'{var}_missing_days'] = missing[var]
                row[f'{var}_partial_days'] = int(partial[var].loc[first:last,district].sum())
                row[f'{var}_missing_cell_days'] = int(missing_cells[var].loc[first:last,district].sum())
            row['rain_normal_complete_years'] = int(complete_normal_years[district])
            row['rain_normal_missing_days'] = int(normal_missing[district].sum())
            row['rain_normal_partial_days'] = int(partial['rain'].loc['1991-01-01':'2020-12-31',district].sum())
            row['rain_normal_missing_cell_days'] = int(missing_cells['rain'].loc['1991-01-01':'2020-12-31',district].sum())
            row['grid_validity_reference_year'] = 2018
            row['spatial_method'] = 'equal mean of valid grid centres inside dashboard district; nearest valid to centroid if none'
            row['heat_days_method'] = 'count days with district daily mean tmax > 40 C'
            row['normal_method'] = 'sum of June-May monthly normals; calendar baseline 1991-2020'
            row['source'] = f'IMD gridded archive via imdlib {imd.__version__}; rain 0.25 degree; temperatures 1 degree'
            result.append(row)

    assert len(result)==34*7
    assert len({(r['district'],r['year']) for r in result})==238
    metrics = ['rainfall_mm','rainfall_departure_pct','tmax_mean_c','tmin_mean_c','days_above_40c']
    for row in result:
        assert row['rainfall_mm']=='' or row['rainfall_mm']>=0
        assert row['days_above_40c']=='' or 0<=row['days_above_40c']<=row['days_expected']
        assert row['tmax_mean_c']=='' or row['tmin_mean_c']=='' or row['tmax_mean_c']>=row['tmin_mean_c']
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open('x', encoding='utf-8', newline='') as handle:
        writer = csv.DictWriter(handle,fieldnames=list(result[0]))
        writer.writeheader()
        writer.writerows(result)
    report = {
        'output':str(OUTPUT),
        'rows':len(result),
        'districts':len(districts),
        'years':sorted({r['year'] for r in result}),
        'boundary_repairs':repairs,
        'fallbacks':{var:[d for d in districts if metadata[var][d]['nearest_cell']] for var in VARIABLES},
        'missing_metrics':{m:sum(r[m]=='' for r in result) for m in metrics},
        'missing_district_days':{var:sum(r[f'{var}_missing_days'] for r in result) for var in VARIABLES},
        'partial_district_days':{var:sum(r[f'{var}_partial_days'] for r in result) for var in VARIABLES},
        'missing_cell_days':{var:sum(r[f'{var}_missing_cell_days'] for r in result) for var in VARIABLES},
        'missing_normal_days':int(normal_missing.to_numpy().sum()),
        'partial_normal_days':int(partial['rain'].loc['1991-01-01':'2020-12-31'].to_numpy().sum()),
        'missing_normal_cell_days':int(missing_cells['rain'].loc['1991-01-01':'2020-12-31'].to_numpy().sum()),
        'incomplete_normals':[d for d in districts if complete_normal_years[d]!=30],
        'sha256':hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
    }
    (WORK/'grid_selection.json').write_text(json.dumps(metadata,indent=2))
    (WORK/'report.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2),flush=True)


if __name__=='__main__':
    main()
