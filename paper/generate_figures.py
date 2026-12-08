import json
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import FancyBboxPatch

PAPER_DIR = Path(__file__).resolve().parent
METRICS_PATH = PAPER_DIR / '.figure-metrics.json'

plt.rcParams.update({
    'font.family': 'serif',
    'font.serif': ['Times New Roman', 'DejaVu Serif'],
    'font.size': 8.5,
    'axes.labelsize': 8.5,
    'xtick.labelsize': 8,
    'ytick.labelsize': 8,
    'figure.dpi': 300,
    'savefig.dpi': 300,
    'savefig.bbox': 'tight',
    'axes.spines.top': False,
    'axes.spines.right': False,
})

C_NAVY = '#1e3a8a'
C_BLUE = '#2563eb'
C_TEAL = '#0f766e'
C_SLATE = '#334155'
C_GRAY_BG = '#f8fafc'
C_BORDER = '#94a3b8'
C_RED = '#b91c1c'

def make_fig1_pipeline():
    fig, ax = plt.subplots(figsize=(7.2, 1.7), dpi=300)
    ax.axis('off')
    steps = [
        ('1. Primary Ingestion', 'Greenhouse, Ashby\nLever, Workable\nTeamtailor feeds'),
        ('2. Normalization', 'Multi-city dedup\nCanonical titles\nStale URL pruning'),
        ('3. Web3 Audit', 'Native digital assets\nProtocol core teams\nFintech exclusion'),
        ('4. Scoring Engine', 'Volume (60 pts)\nDiversity (20 pts)\nRemote (10 pts)\nSalary (10 pts)'),
        ('5. Live Publication', 'hashtagweb3.com\nTop 100 ranking\nContinuous updates')
    ]
    n = len(steps)
    box_w = 1.25
    box_h = 1.28
    spacing = 1.45
    y_center = 0.70
    for i, (title, desc) in enumerate(steps):
        x = i * spacing + 0.05
        box = FancyBboxPatch((x, y_center - box_h/2), box_w, box_h,
                             boxstyle='round,pad=0.04,rounding_size=0.08',
                             facecolor=C_GRAY_BG, edgecolor=C_NAVY if i in (0, 3, 4) else C_BORDER,
                             linewidth=1.2)
        ax.add_patch(box)
        ax.text(x + box_w/2, y_center + 0.40, title, ha='center', va='center',
                fontsize=7.2, fontweight='bold', color=C_NAVY)
        ax.plot([x + 0.10, x + box_w - 0.10], [y_center + 0.24, y_center + 0.24], color='#cbd5e1', lw=0.6)
        ax.text(x + box_w/2, y_center - 0.16, desc, ha='center', va='center',
                fontsize=6.5, color=C_SLATE, linespacing=1.35)
        if i < n - 1:
            ax.annotate('', xy=(x + box_w + 0.15, y_center), xytext=(x + box_w + 0.04, y_center),
                        arrowprops=dict(arrowstyle='->', color=C_BLUE, lw=1.3))
    ax.set_xlim(-0.02, (n - 1) * spacing + box_w + 0.10)
    ax.set_ylim(0.0, 1.45)
    fig.savefig(PAPER_DIR / 'figure1_pipeline.png', bbox_inches='tight')
    plt.close(fig)

def make_fig2_points():
    components = ['Active Roles\n(Volume)', 'Departments\n(Diversity)', 'Remote Work\n(Flexibility)', 'Salary Listed\n(Transparency)']
    points = [60, 20, 10, 10]
    fig, ax = plt.subplots(figsize=(5.2, 1.8), dpi=300)
    bars = ax.bar(components, points, color=[C_NAVY, C_BLUE, C_TEAL, '#38bdf8'], width=0.48, edgecolor='none')
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width()/2.0, h + 1.2,
                f'{int(h)} pts', ha='center', va='bottom', fontsize=8, fontweight='bold', color=C_SLATE)
    ax.set_ylim(0, 75)
    ax.set_ylabel('Maximum Points')
    fig.savefig(PAPER_DIR / 'figure2_points.png', bbox_inches='tight')
    plt.close(fig)

def make_fig3_curve():
    jobs = np.arange(1, 76)
    v_log = 60.0 * np.log(1.0 + jobs) / np.log(1.0 + 75.0)
    v_lin = 60.0 * (jobs / 75.0)
    fig, ax = plt.subplots(figsize=(5.2, 1.9), dpi=300)
    ax.plot(jobs, v_log, label='Hashtag Web3 Logarithmic Model', color=C_NAVY, lw=1.8)
    ax.plot(jobs, v_lin, label='Uncalibrated Linear Scaling', color='#94a3b8', lw=1.3, ls='--')
    points_to_mark = [2, 10, 24, 46, 75]
    for j in points_to_mark:
        score = 60.0 * np.log(1.0 + j) / np.log(1.0 + 75.0)
        ax.plot(j, score, 'o', color=C_TEAL, markersize=4.0)
        offset_x = 1.5 if j < 70 else -16.0
        offset_y = -3.0 if j < 70 else 2.0
        ax.text(j + offset_x, score + offset_y, f'{j}j = {score:.1f}p', fontsize=7, color=C_SLATE)
    ax.set_xlabel('Verified Active Jobs')
    ax.set_ylabel('Volume Score (Points)')
    ax.set_xlim(0, 82)
    ax.set_ylim(0, 72)
    ax.legend(loc='lower right', frameon=False, fontsize=7.5)
    fig.savefig(PAPER_DIR / 'figure3_curve.png', bbox_inches='tight')
    plt.close(fig)

def load_metrics() -> dict:
    if not METRICS_PATH.exists():
        return {}
    return json.loads(METRICS_PATH.read_text(encoding='utf-8'))


def short_sector_label(name: str) -> str:
    replacements = {
        'Exchanges and Custody': 'Exchanges',
        'Fintech and Payments': 'Fintech',
        'Trading and Quant': 'Trading',
        'Security and Auditing': 'Security',
        'AI and DePIN': 'AI DePIN',
        'DeFi Protocols': 'DeFi',
        'Venture and Research': 'Venture',
        'Infrastructure and Tooling': 'Infra',
        'L1 and L2 Protocols': 'L1 L2',
        'Prediction Markets': 'Prediction',
        'Web3 Infrastructure': 'Web3 Infra',
    }
    return replacements.get(name, name[:10])


def make_fig4_concentration(metrics: dict):
    tiers = ['Top 10\nEmployers', 'Top 25\nEmployers', 'Top 50\nEmployers', 'Top 100\nEmployers']
    concentration = metrics.get('concentration', {})
    jobs_cum = concentration.get('jobs', [388, 640, 861, 1115])
    pct_cum = concentration.get('pct', [34.8, 57.4, 77.2, 100.0])
    fig, ax = plt.subplots(figsize=(5.2, 1.9), dpi=300)
    x = np.arange(len(tiers))
    bars = ax.bar(x, pct_cum, color=[C_NAVY, C_BLUE, C_TEAL, '#64748b'], width=0.48, edgecolor='none')
    for i, bar in enumerate(bars):
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width()/2.0, h + 1.8,
                f'{h:.1f}%\n({jobs_cum[i]} jobs)', ha='center', va='bottom', fontsize=7.5, color=C_SLATE)
    ax.set_xticks(x)
    ax.set_xticklabels(tiers)
    ax.set_ylim(0, 125)
    ax.set_ylabel('Cumulative Share (%)')
    fig.savefig(PAPER_DIR / 'figure4_concentration.png', bbox_inches='tight')
    plt.close(fig)

def make_fig5_sectors(metrics: dict):
    sector_labels = metrics.get('sector_labels', [])
    shares = metrics.get('sector_shares', [])
    if not sector_labels or not shares:
        sector_labels = ['Exchanges', 'Fintech', 'Trading', 'Security', 'AI DePIN', 'DeFi', 'Venture', 'Infra', 'L1 L2', 'Prediction', 'Web3 Infra']
        shares = [35.2, 20.6, 10.2, 8.7, 8.1, 5.2, 3.7, 3.5, 3.0, 1.2, 0.7]
    sectors = [short_sector_label(label) for label in sector_labels]
    fig, ax = plt.subplots(figsize=(5.4, 2.0), dpi=300)
    x = np.arange(len(sectors))
    bars = ax.bar(x, shares, color=[C_NAVY if s > 15 else (C_BLUE if s > 5 else C_TEAL) for s in shares], width=0.55, edgecolor='none')
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width()/2.0, h + 0.8,
                f'{h:.1f}%', ha='center', va='bottom', fontsize=7, color=C_SLATE)
    ax.set_xticks(x)
    ax.set_xticklabels(sectors, rotation=35, ha='right')
    ax.set_ylim(0, max(42, max(shares) + 8 if shares else 42))
    ax.set_ylabel('Share of Open Roles (%)')
    fig.savefig(PAPER_DIR / 'figure5_sectors.png', bbox_inches='tight')
    plt.close(fig)

def make_fig6_remote(metrics: dict):
    remote_map = metrics.get('remote_by_sector', {})
    if remote_map:
        ordered = sorted(remote_map.items(), key=lambda item: item[1], reverse=True)
        subsectors = [short_sector_label(name) for name, _ in ordered]
        remote_shares = [value for _, value in ordered]
    else:
        subsectors = ['Infra', 'Security', 'Web3 Infra', 'DeFi', 'AI DePIN', 'Exchanges', 'L1 L2', 'Fintech', 'Prediction', 'Trading', 'Venture']
        remote_shares = [77, 76, 50, 43, 42, 42, 39, 33, 23, 6, 5]
    colors = [C_TEAL if s >= 50 else (C_BLUE if s >= 30 else C_RED) for s in remote_shares]
    fig, ax = plt.subplots(figsize=(5.4, 2.0), dpi=300)
    x = np.arange(len(subsectors))
    bars = ax.bar(x, remote_shares, color=colors, width=0.55, edgecolor='none')
    for bar in bars:
        h = bar.get_height()
        ax.text(bar.get_x() + bar.get_width()/2.0, h + 1.2,
                f'{int(h)}%', ha='center', va='bottom', fontsize=7, color=C_SLATE)
    ax.set_xticks(x)
    ax.set_xticklabels(subsectors, rotation=35, ha='right')
    ax.set_ylim(0, 92)
    ax.set_ylabel('Remote Share (%)')
    fig.savefig(PAPER_DIR / 'figure6_remote.png', bbox_inches='tight')
    plt.close(fig)

if __name__ == '__main__':
    metrics = load_metrics()
    make_fig1_pipeline()
    make_fig2_points()
    make_fig3_curve()
    make_fig4_concentration(metrics)
    make_fig5_sectors(metrics)
    make_fig6_remote(metrics)
    print('All figures built successfully.')
