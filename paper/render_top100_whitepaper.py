#!/usr/bin/env python3.12
"""Sync top100_paper.tex and figure PNGs from content/top100-employers.json."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = REPO_ROOT / 'content' / 'top100-employers.json'
PAPER_DIR = Path(__file__).resolve().parent
TEX_PATH = PAPER_DIR / 'top100_paper.tex'


def latex_escape(text: str) -> str:
    mapping = {
        '&': r'\&',
        '%': r'\%',
        '#': r'\#',
        '_': r'\_',
    }
    return ''.join(mapping.get(ch, ch) for ch in text)


def paper_sector(category: str) -> str:
    return (
        category.replace(' & ', ' and ')
        .replace(' / ', ' and ')
        .replace('/', ' and ')
    )


def load_index() -> dict:
    with DATA_PATH.open(encoding='utf-8') as handle:
        return json.load(handle)


def concentration_stats(employers: list[dict]) -> dict[int, tuple[int, float]]:
    jobs = [e['activeJobs'] for e in employers]
    total = sum(jobs)
    tiers = {}
    for n in (10, 25, 50, 100):
        tier_jobs = sum(jobs[:n])
        tiers[n] = (tier_jobs, round((tier_jobs / total) * 100, 1) if total else 0.0)
    return tiers


def sector_aggregates(employers: list[dict]) -> list[dict]:
    buckets: dict[str, dict] = defaultdict(lambda: {
        'companies': 0,
        'jobs': 0,
        'remote_weighted': 0,
        'pay_weighted': 0,
        'top_name': '',
        'top_jobs': -1,
    })
    total_jobs = sum(e['activeJobs'] for e in employers)
    for emp in employers:
        sector = paper_sector(emp['category'])
        row = buckets[sector]
        jobs = emp['activeJobs']
        row['companies'] += 1
        row['jobs'] += jobs
        row['remote_weighted'] += emp['remotePercentage'] * jobs
        row['pay_weighted'] += emp['salaryTransparencyPct'] * jobs
        if jobs > row['top_jobs']:
            row['top_jobs'] = jobs
            row['top_name'] = emp['name']
    results = []
    for name, row in buckets.items():
        jobs = row['jobs']
        remote = round(row['remote_weighted'] / jobs) if jobs else 0
        pay = round(row['pay_weighted'] / jobs) if jobs else 0
        share = round((jobs / total_jobs) * 100, 1) if total_jobs else 0.0
        results.append({
            'name': name,
            'companies': row['companies'],
            'jobs': jobs,
            'share': share,
            'remote': remote,
            'pay': pay,
            'top_name': row['top_name'],
            'top_jobs': row['top_jobs'],
        })
    results.sort(key=lambda item: item['jobs'], reverse=True)
    return results


def remote_by_sector(employers: list[dict]) -> dict[str, int]:
    remote_weighted: dict[str, int] = defaultdict(int)
    jobs_by_sector: dict[str, int] = defaultdict(int)
    for emp in employers:
        sector = paper_sector(emp['category'])
        jobs = emp['activeJobs']
        jobs_by_sector[sector] += jobs
        remote_weighted[sector] += emp['remotePercentage'] * jobs
    return {
        sector: round(remote_weighted[sector] / jobs_by_sector[sector])
        for sector in jobs_by_sector
    }


def census_rows(employers: list[dict]) -> str:
    lines = []
    for emp in employers:
        lines.append(
            f"{emp['rank']} & {latex_escape(emp['name'])} & {latex_escape(paper_sector(emp['category']))} & "
            f"{emp['activeJobs']} & {emp['departmentCount']} & {emp['remotePercentage']}\\% & "
            f"{emp['salaryTransparencyPct']}\\% & {emp['scores']['composite']:.1f} \\\\[0.5pt]"
        )
    return '\n'.join(lines)


def sector_table_rows(sectors: list[dict]) -> str:
    lines = []
    for idx, sector in enumerate(sectors):
        suffix = ' \\\\[1pt]' if idx < len(sectors) - 1 else ' \\\\'
        lines.append(
            f"{sector['name']} & {sector['companies']} & {sector['jobs']} & {sector['share']}\\% & "
            f"{sector['remote']}\\% & {sector['pay']}\\% & "
            f"{sector['top_name']} ({sector['top_jobs']} jobs){suffix}"
        )
    return '\n'.join(lines)


def patch_tex(tex: str, data: dict) -> str:
    employers = data['employers']
    tiers = concentration_stats(employers)
    sectors = sector_aggregates(employers)
    total_jobs = data['totalActiveJobs']
    avg_remote = data['avgRemotePct']
    three_plus = sum(1 for e in employers if e['activeJobs'] >= 3)

    top10_pct = tiers[10][1]
    remote_sectors = remote_by_sector(employers)
    infra_remote = remote_sectors.get('Infrastructure and Tooling', 0)
    trading_remote = remote_sectors.get('Trading and Quant', 0)
    abstract_re = (
        r'(where the top ten employers account for )([0-9.]+)(\\% of all open positions\. '
        r'Remote work availability averages )([0-9]+)(\\% across the index, with software infrastructure reaching )([0-9]+)'
        r'(\\% while quantitative trading desks report )([0-9]+)(\\%\.)'
    )
    tex = re.sub(
        abstract_re,
        rf'\g<1>{top10_pct}\g<3>{avg_remote}\g<5>{infra_remote}\g<7>{trading_remote}\g<9>',
        tex,
        count=1,
    )

    conc_re = (
        r'(the top 10 organizations account for )([0-9]+)( open jobs, representing )([0-9.]+)(\\% of all tracked positions\. '
        r'The top 25 employers account for )([0-9]+)( jobs, representing )([0-9.]+)(\\% of the total\. '
        r'The top 50 employers account for )([0-9]+)( jobs, representing )([0-9.]+)(\\% of the total\.)'
    )
    tex = re.sub(
        conc_re,
        (
            rf'\g<1>{tiers[10][0]}\g<3>{tiers[10][1]}\g<5>{tiers[25][0]}\g<7>{tiers[25][1]}\g<9>'
            rf'{tiers[50][0]}\g<11>{tiers[50][1]}\g<13>'
        ),
        tex,
        count=1,
    )

    if sectors:
        lead = sectors[0]
        second = sectors[1] if len(sectors) > 1 else sectors[0]
        third = sectors[2] if len(sectors) > 2 else sectors[0]
        sector_re = (
            r'(Centralized Exchanges and Custody platforms lead all categories, accounting for )([0-9]+)( positions \()([0-9.]+)(\\%\) across )([0-9]+)( organizations\. '
            r'Fintech and Payments platforms represent the second largest segment, with )([0-9]+)( positions \()([0-9.]+)(\\%\) across )([0-9]+)( organizations\. '
            r'Quantitative Trading and Market Making firms account for )([0-9]+)( positions \()([0-9.]+)(\\%\) across )([0-9]+)( organizations\.)'
        )
        tex = re.sub(
            sector_re,
            (
                rf"\g<1>{lead['jobs']}\g<3>{lead['share']}\g<5>{lead['companies']}\g<7>"
                rf"{second['jobs']}\g<9>{second['share']}\g<11>{second['companies']}\g<13>"
                rf"{third['jobs']}\g<15>{third['share']}\g<17>{third['companies']}\g<19>"
            ),
            tex,
            count=1,
        )

    remote_intro_re = r'(Across the entire index of 100 employers, approximately )([0-9]+)(\\% of tracked listings are marked as remote\.)'
    tex = re.sub(remote_intro_re, rf'\g<1>{avg_remote}\g<3>', tex, count=1)

    salary_re = (
        r'(Across the index snapshot, approximately )([0-9]+)(\\% to )([0-9]+)(\\% of active listings disclose upfront cash compensation ranges\.)'
    )
    low = max(0, data['avgSalaryTransparencyPct'] - 2)
    high = min(100, data['avgSalaryTransparencyPct'] + 2)
    tex = re.sub(salary_re, rf'\g<1>{low}\g<3>{high}\g<5>', tex, count=1)

    dataset_re = (
        r'(In our current dataset, every organization in the top 100 maintains at least two open roles, and )([0-9]+)( employers maintain three or more active positions\.)'
    )
    tex = re.sub(dataset_re, rf'\g<1>{three_plus}\g<3>', tex, count=1)

    table_re = re.compile(
        r'(\\caption\{Summary of sector metrics across the top 100 employers\}[\s\S]*?\\midrule\n)'
        r'(.*?)'
        r'(\n\\bottomrule\n\\end\{tabularx\})',
        re.DOTALL,
    )
    sector_body = sector_table_rows(sectors)
    tex = table_re.sub(lambda match: match.group(1) + sector_body + match.group(3), tex, count=1)

    census_re = re.compile(
        r'(\\endlastfoot\n)(.*?)(\n\\end\{xltabular\})',
        re.DOTALL,
    )
    census_body = census_rows(employers)
    tex = census_re.sub(lambda match: match.group(1) + census_body + match.group(3), tex, count=1)

    if '2026' in tex:
        raise AssertionError('2026 found in tex after render')
    if '—' in tex or '–' in tex:
        raise AssertionError('em dash found in tex after render')
    if 'percent' in tex.lower():
        raise AssertionError('percent word found in tex after render')

    return tex


PYTHON_FOR_FIGURES = '/opt/homebrew/bin/python3.12'


def render_figures(data: dict) -> None:
    script = PAPER_DIR / 'generate_figures.py'
    payload = PAPER_DIR / '.figure-metrics.json'
    employers = data['employers']
    tiers = concentration_stats(employers)
    sectors = sector_aggregates(employers)
    remote = remote_by_sector(employers)

    metrics = {
        'concentration': {
            'jobs': [tiers[10][0], tiers[25][0], tiers[50][0], data['totalActiveJobs']],
            'pct': [tiers[10][1], tiers[25][1], tiers[50][1], 100.0],
        },
        'sector_shares': [s['share'] for s in sectors],
        'sector_labels': [s['name'] for s in sectors],
        'remote_by_sector': remote,
    }
    payload.write_text(json.dumps(metrics, indent=2), encoding='utf-8')
    subprocess.run([PYTHON_FOR_FIGURES, str(script)], cwd=PAPER_DIR, check=True)


def main() -> None:
    data = load_index()
    tex = TEX_PATH.read_text(encoding='utf-8')
    TEX_PATH.write_text(patch_tex(tex, data), encoding='utf-8')
    render_figures(data)
    print(f'Rendered {TEX_PATH} and figure assets from {DATA_PATH}')


if __name__ == '__main__':
    main()