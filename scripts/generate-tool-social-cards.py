#!/usr/bin/env python3
"""Build the versioned social cards from IonicRide's existing editorial artwork."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / 'assets/portal-images'
OUT = ROOT / 'assets/social'
FONT = Path('/usr/share/fonts/truetype/dejavu')
CARDS = {
    'tools': ('UAE Daily Tools', 'Check rates, plan and calculate', 'mobility'),
    'gold': ('Gold Prices', 'UAE rates, trends and calculator', 'gold'),
    'silver': ('Silver Prices', 'UAE rates, trends and calculator', 'silver'),
    'currency': ('Currency UAE', 'Exchange rates and converter', 'currency'),
    'prayer': ('Prayer Times', 'Daily times and Islamic calendar', 'prayer'),
    'parking': ('Parking UAE', 'Find zones, fees and SMS formats', 'parking'),
    'salary': ('Salary & Jobs', 'UAE employment tools and guides', 'salary'),
    'finance': ('Finance UAE', 'Loans, calculators and banking', 'finance'),
    'ride-finder': ('Ride Finder', 'Find an e-bike or scooter', 'mobility'),
    'appliance-electricity': ('Electricity Cost', 'Calculate appliance running costs', 'finance'),
}

def render(slug, title, subtitle, artwork):
    page = Image.new('RGB', (1200, 630), '#fff9f4')
    draw = ImageDraw.Draw(page)
    accent = '#e8533f'
    draw.rectangle((0, 0, 1200, 16), fill=accent)
    draw.rounded_rectangle((711, 88, 1143, 542), radius=42, fill='#f1e5db')
    art = ImageOps.fit(Image.open(ART / (artwork + '.webp')).convert('RGB'), (408, 430))
    mask = Image.new('L', art.size)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, 407, 429), radius=30, fill=255)
    page.paste(art, (723, 100), mask)
    draw.rounded_rectangle((67, 95, 115, 143), radius=13, fill=accent)
    draw.line([(79, 130), (87, 109), (93, 125), (101, 108)], fill='white', width=4)
    sans = FONT / 'DejaVuSans.ttf'
    bold = FONT / 'DejaVuSans-Bold.ttf'
    heading = FONT / 'DejaVuSerif-Bold.ttf'
    draw.text((130, 101), 'IonicRide', font=ImageFont.truetype(str(bold), 30), fill='#28201e')
    draw.text((72, 221), 'UNITED ARAB EMIRATES', font=ImageFont.truetype(str(bold), 19), fill='#924333')
    font_size = 70
    while True:
        font = ImageFont.truetype(str(heading), font_size)
        if draw.textlength(title, font=font) <= 595:
            break
        font_size -= 1
    draw.text((68, 251), title, font=font, fill='#28201e', stroke_width=0)
    draw.rounded_rectangle((72, 345, 138, 352), radius=3, fill=accent)
    draw.text((72, 379), subtitle, font=ImageFont.truetype(str(sans), 29), fill='#5f4c46')
    draw.text((72, 523), 'ionicride.com', font=ImageFont.truetype(str(bold), 24), fill='#5f4c46')
    page.save(OUT / (slug + '-v1.jpg'), 'JPEG', quality=88, optimize=True, progressive=True)

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True)
    for section, info in CARDS.items():
        render(section, *info)
