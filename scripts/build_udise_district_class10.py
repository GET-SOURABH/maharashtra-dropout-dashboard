#!/usr/bin/env python3
"""Build the district Class 10 estimate directly from read-only UDISE ZIPs.

For each t, match school pseudocodes in t and t+1. Use rural status and
district from the t profile, and sum boys + girls in Classes 1–10 from
enrolment item_group=1 (legacy General/SC/ST/OBC rows). Aggregate the
matched-school counts within each district before calculating:

    100 * (1 - product(Class[i+1, t+1] / Class[i, t], i=1..9))

No repeaters adjustment, clipping, school-level averaging, or intermediate
rounding is applied. Negative estimates are retained. Output includes the
class totals and nine ratios so every estimate can be checked independently.
Only the output CSV is written; archives are streamed without extraction.
"""

import argparse
import csv
import io
import math
from contextlib import contextmanager
from pathlib import Path
from zipfile import ZipFile


BASE_YEARS = (2018, 2019, 2020, 2022, 2023, 2024)
SOCIAL_GROUPS = {"GENERAL", "SC", "ST", "OBC"}
# User-supplied cross-checks only; these numbers never enter the calculation.
REFERENCE_CHECKS = {
    "Palghar": (24, 28, 29, 27, 23, 24),
    "Nandurbar": (35, 27, 21, 32, 30, 18),
}


def year_label(start):
    return f"{start}-{str(start + 1)[-2:]}"


def canonical(value):
    return " ".join(value.strip().upper().split())


def find_archive(raw_dir, year, prefix):
    matches = sorted((raw_dir / year).glob(prefix + "_*.zip"))
    if len(matches) != 1:
        raise ValueError(f"Expected one {prefix} archive for {year}: {matches}")
    return matches[0]


@contextmanager
def zipped_csv(path):
    with ZipFile(path, "r") as archive:
        members = [n for n in archive.namelist()
                   if n.lower().endswith(".csv") and not n.startswith("__MACOSX/")]
        if len(members) != 1:
            raise ValueError(f"Expected one CSV in {path}: {members}")
        with archive.open(members[0], "r") as raw:
            with io.TextIOWrapper(raw, encoding="utf-8-sig", newline="") as text:
                reader = csv.reader(text)
                columns = {name.strip(): i for i, name in enumerate(next(reader))}
                yield columns, reader


def school_column(columns):
    for name in ("pseudocode", "psuedocode"):
        if name in columns:
            return columns[name]
    raise ValueError("Missing school pseudocode column")


def district_mapping(root):
    with (root / "dashboard/data/SECC_GP_Ranking.csv").open(
            encoding="utf-8-sig", newline="") as source:
        districts = {canonical(r["District"]): r["District"].strip().title()
                     for r in csv.DictReader(source)}
    if len(districts) != 34:
        raise ValueError(f"Expected 34 SECC districts; found {len(districts)}")
    aliases = dict(districts)
    with (root / "dashboard/data/UDISE_District_Mapping_v2.csv").open(
            encoding="utf-8-sig", newline="") as source:
        for row in csv.DictReader(source):
            aliases[canonical(row["udise_district"])] = districts[
                canonical(row["secc_district"])]
    return aliases, sorted(districts.values())


def read_profiles(path, aliases):
    profiles = {}
    with zipped_csv(path) as (columns, rows):
        code_idx = school_column(columns)
        for row in rows:
            if canonical(row[columns["state"]]) != "MAHARASHTRA":
                continue
            raw_district = canonical(row[columns["district"]])
            district = aliases.get(raw_district)
            if district is None:
                if "MUMBAI" in raw_district:
                    continue
                raise ValueError(f"Unmapped Maharashtra district: {raw_district}")
            code = row[code_idx].strip()
            profile = (district, row[columns["rural_urban"]].strip() == "1")
            if not code or (code in profiles and profiles[code] != profile):
                raise ValueError(f"Missing/conflicting school profile in {path}: {code}")
            profiles[code] = profile
    return profiles


def read_enrolment(path, profiles):
    enrolment = {}
    seen_items = set()
    with zipped_csv(path) as (columns, rows):
        code_idx = school_column(columns)
        modern = "item_group" in columns
        group_idx = columns["item_group" if modern else "item_desc"]
        item_idx = columns.get("item_id")
        count_columns = [(columns[f"c{i}_b"], columns[f"c{i}_g"])
                         for i in range(1, 11)]
        for row in rows:
            group = canonical(row[group_idx])
            if (modern and group != "1") or (not modern and group not in SOCIAL_GROUPS):
                continue
            code = row[code_idx].strip()
            if code not in profiles:
                continue
            item = row[item_idx].strip() if modern else group
            identity = (code, item)
            if identity in seen_items:
                raise ValueError(f"Duplicate enrolment category in {path}: {identity}")
            seen_items.add(identity)
            totals = enrolment.setdefault(code, [0] * 10)
            for i, (boys, girls) in enumerate(count_columns):
                b, g = int(row[boys] or 0), int(row[girls] or 0)
                if b < 0 or g < 0:
                    raise ValueError(f"Negative enrolment count in {path}: {code}")
                totals[i] += b + g
    return enrolment


def load_year(year, sources, aliases):
    profile_path, enrolment_path = sources[year]
    profiles = read_profiles(profile_path, aliases)
    enrolment = read_enrolment(enrolment_path, profiles)
    print(f"Loaded {year}: {len(profiles):,} profiles, "
          f"{len(enrolment):,} schools with social-category enrolment", flush=True)
    return profiles, enrolment


def calculate_pair(year, current, following, districts):
    profiles, enrolment = current
    next_profiles, next_enrolment = following
    totals = {d: {"t": [0] * 10, "t1": [0] * 10, "schools": 0}
              for d in districts}
    # Inner school panel: present in profile and enrolment files in both years.
    for code in profiles.keys() & next_profiles.keys() & enrolment.keys() & next_enrolment.keys():
        district, rural_at_t = profiles[code]
        if not rural_at_t:
            continue
        district_totals = totals[district]
        district_totals["schools"] += 1
        for i in range(10):
            district_totals["t"][i] += enrolment[code][i]
            district_totals["t1"][i] += next_enrolment[code][i]
    results = []
    for district in districts:
        group = totals[district]
        if not group["schools"] or any(v <= 0 for v in group["t"][:9]):
            raise ValueError(f"Missing school panel/class denominator: {district}, {year}")
        ratios = [group["t1"][i + 1] / group["t"][i] for i in range(9)]
        missing = 100 * (1 - math.prod(ratios))
        result = {"district": district, "year": year,
                  "children_missing_class10_pct": f"{missing:.12f}",
                  "panel_schools": group["schools"]}
        result.update({f"class{i + 1}_t": value for i, value in enumerate(group["t"])})
        result.update({f"class{i + 1}_t1": value for i, value in enumerate(group["t1"])})
        result.update({f"ratio_{i + 1}_to_{i + 2}": f"{value:.17g}"
                       for i, value in enumerate(ratios)})
        results.append(result)
    print(f"Calculated {year}: {len(results)} districts", flush=True)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    root = args.root.resolve()
    raw_dir = root / "data_udise"
    output = (args.output or root / "dashboard/data/UDISE_District_Class10_All.csv").resolve()
    if output.is_relative_to(raw_dir.resolve()):
        raise ValueError("Output must be outside the raw UDISE directory")
    aliases, districts = district_mapping(root)
    needed_years = sorted({year_label(y + offset) for y in BASE_YEARS for offset in (0, 1)})
    sources = {year: (find_archive(raw_dir, year, "profile_data_1"),
                      find_archive(raw_dir, year, "enrolment_data_1"))
               for year in needed_years}
    input_state = {path: (path.stat().st_size, path.stat().st_mtime_ns)
                   for pair in sources.values() for path in pair}
    cache = {}
    results = []
    for base_year in BASE_YEARS:
        year, next_year = year_label(base_year), year_label(base_year + 1)
        for label in (year, next_year):
            if label not in cache:
                cache[label] = load_year(label, sources, aliases)
        results.extend(calculate_pair(year, cache[year], cache[next_year], districts))
        cache = {next_year: cache[next_year]}
    assert len(results) == len(districts) * len(BASE_YEARS)
    for path, snapshot in input_state.items():
        if (path.stat().st_size, path.stat().st_mtime_ns) != snapshot:
            raise RuntimeError(f"Source archive changed while reading: {path}")
    results.sort(key=lambda row: (row["district"], row["year"]))
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("w", encoding="utf-8", newline="") as target:
        writer = csv.DictWriter(target, fieldnames=list(results[0]))
        writer.writeheader()
        writer.writerows(results)
    print(f"Wrote {output}: {len(districts)} districts, {len(results)} district-year rows")
    for district, expected in REFERENCE_CHECKS.items():
        values = [float(row["children_missing_class10_pct"])
                  for row in results if row["district"] == district]
        print(f"{district}: " + ", ".join(f"{v:.2f}" for v in values))
        max_error = max(abs(actual - check) for actual, check in zip(values, expected))
        if max_error > 1:
            raise ValueError(f"{district} differs from reference by up to {max_error:.2f}")
    print("Both reference rows are within 1 child out of 100; source ZIPs unchanged.")


if __name__ == "__main__":
    main()
