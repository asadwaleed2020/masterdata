#!/usr/bin/env python3
"""Apply tool social metadata and mobility/tool cross-navigation without rewriting HTML."""
import argparse
import re
from html import escape
from pathlib import Path

DEFAULT_ROOT = Path(__file__).resolve().parent.parent
HOST = 'https://ionicride.com'
SECTIONS = {
    'tools': 'UAE Daily Tools',
    'gold': 'Gold Prices',
    'silver': 'Silver Prices',
    'currency': 'Currency UAE',
    'prayer': 'Prayer Times',
    'parking': 'Parking UAE',
    'salary': 'Salary & Jobs',
    'finance': 'Finance UAE',
    'ride-finder': 'Ride Finder',
    'appliance-electricity': 'Electricity Cost',
}
# Historical Search Console query themes: scooter fines, the RTA permit, and popular buying guides.
# The rules and legal-zones pages are companion pages, not asserted to be traffic-ranked.
SCOOTER_GUIDES = (
    'guides/dubai-e-scooter-fine-checker',
    'guides/dubai-e-scooter-fines-2026-aed-200-500-complete-breakdown',
    'guides/how-to-check-e-scooter-fines-dubai-rta-app-pay-online-2026',
    'uae-laws/e-scooter-license-dubai-how-to-apply-cost-requirements-2026',
    'uae-laws/e-scooter-laws-dubai-2026-legal-status-rta-rules-explained',
    'uae-laws/dubai-e-scooter-legal-zones-2026-21-areas-interactive-map',
    'reviews/best-electric-scooter-dubai-2026',
)
RULES = (
    ('Dubai e-scooter rules', '/' + SCOOTER_GUIDES[4] + '/'),
    ('RTA riding permit', '/' + SCOOTER_GUIDES[3] + '/'),
    ('Where you can ride', '/' + SCOOTER_GUIDES[5] + '/'),
)
TOOLS = (
    ('UAE parking zones and fees', '/parking/'),
    ('Dubai parking guide', '/parking/dubai/'),
    ('IonicRide Ride Finder', '/ride-finder/'),
)
SEO_TAG = re.compile(
    r'<meta\b(?=[^>]*\b(?:property|name)\s*=\s*["\x27]'
    r'(?:og:image(?::[-_a-z]+)?|twitter:(?:image(?::alt)?|card))["\x27])[^>]*>\s*',
    re.I,
)
BOX_MARKER = 'data-ir-crosslink='
END_HEAD = re.compile(r'</head\s*>', re.I)
END_MAIN = re.compile(r'</main\s*>', re.I)
WP_CONTENT = re.compile(r'<div\b[^>]*\bclass=["\x27]entry-content single-content["\x27][^>]*>', re.I)


def inject_before(pat, text, addition):
    assert len(list(pat.finditer(text))) == 1, pat.pattern
    return pat.sub(lambda hit: addition + hit.group(), text, count=1)


def with_social(text, section, title):
    img = f'{HOST}/assets/social/{section}-v1.jpg'
    alt = escape(f'IonicRide | {title}', quote=True)
    tags = (
        f'<meta property="og:image" content="{img}">'
        '<meta property="og:image:type" content="image/jpeg">'
        '<meta property="og:image:width" content="1200">'
        '<meta property="og:image:height" content="630">'
        f'<meta property="og:image:alt" content="{alt}">'
        '<meta name="twitter:card" content="summary_large_image">'
        f'<meta name="twitter:image" content="{img}">'
        f'<meta name="twitter:image:alt" content="{alt}">'
    )
    return inject_before(END_HEAD, SEO_TAG.sub('', text), tags)


def box(key, title, intro, links):
    # Inline such that the legacy scooter pages do not need to load the new tools layout CSS.
    css = ('margin:1.5rem 0;padding:1.15rem 1.3rem;border:1px solid #e9cfc7;'
           'border-inline-start:4px solid #e8533f;border-radius:12px;background:#fff9f4;color:#28201e')
    anchor_css = 'display:inline-flex;align-items:center;min-height:44px;color:#7d3025;text-decoration:underline'
    items = ''.join(f'<li><a href="{url}" style="{anchor_css}">{label}</a></li>' for label, url in links)
    return (f'<aside {BOX_MARKER}"{key}" aria-labelledby="ir-crosslink-{key}" style="{css}">'
            f'<h2 id="ir-crosslink-{key}" style="margin:0 0 .45rem;font-size:1.35rem">{title}</h2>'
            f'<p style="margin:0 0 .35rem">{intro}</p>'
            f'<ul style="margin:0;padding-inline-start:1.25rem">{items}</ul></aside>')


def run(root, check=False):
    for _, url in (*RULES, *TOOLS):
        assert (root / url.strip('/') / 'index.html').is_file(), f'Broken cross-link: {url}'
    pages = {}
    for section, title in SECTIONS.items():
        asset = root / f'assets/social/{section}-v1.jpg'
        assert asset.is_file(), f'Missing JPEG: {asset}'
        directory = 'shopping/appliance-electricity-calculator' if section == 'appliance-electricity' else section
        targets = sorted((root / directory).rglob('index.html'))
        assert targets, f'Missing tool section: {directory}'
        for file in targets:
            pages[file] = with_social(file.read_text(encoding='utf-8'), section, title)
    for page in (*sorted((root / 'parking').rglob('index.html')), root / 'finance/car-loan/index.html'):
        output = pages[page]
        if f'{BOX_MARKER}"riding"' not in output:
            output = inject_before(END_MAIN, output,
                box('riding', 'Riding in the UAE', 'Switching from driving to a scooter for part of your trip?', RULES))
        pages[page] = output
    for directory in SCOOTER_GUIDES:
        page = root / directory / 'index.html'
        output = page.read_text(encoding='utf-8')
        if f'{BOX_MARKER}"tools"' not in output:
            assert len(list(WP_CONTENT.finditer(output))) == 1, f'Missing guide entry content: {page}'
            output = WP_CONTENT.sub(
                lambda hit: hit.group() + box('tools', 'Useful tools for UAE riders',
                    'Planning a trip with a car and a scooter, or choosing your first ride?', TOOLS), output, count=1)
        pages[page] = output
    dirty = [page for page, output in pages.items() if page.read_text(encoding='utf-8') != output]
    if check and dirty:
        raise SystemExit(f'Tool discovery is missing or stale on {len(dirty)} pages.')
    for page in dirty:
        page.write_text(pages[page], encoding='utf-8')
    print(f'Social metadata on {len(pages) - len(SCOOTER_GUIDES)} tool pages; cross-links on 10 parking/car pages and {len(SCOOTER_GUIDES)} scooter guides. Files changed: {len(dirty)}.')


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--root', type=Path, default=DEFAULT_ROOT)
    cli.add_argument('--check', action='store_true')
    args = cli.parse_args()
    run(args.root.resolve(), args.check)
