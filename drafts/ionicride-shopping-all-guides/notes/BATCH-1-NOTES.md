# IonicRide Shopping drafts: batch 1 (merged guides)

Date: 4 December 2026. Everything is still unpublished, and every file carries `noindex,nofollow`.

## Files in this batch

| Edited file (filename kept) | Replaces | Proposed live URL (canonical) |
|---|---|---|
| `posts/ionicride-air-purifiers-preview.html` | this file + `posts/earlier/air-purifiers.html` | /shopping/home/best-air-purifiers-uae/ |
| `posts/ionicride-dehumidifiers-preview.html` | this file + `posts/earlier/dehumidifiers.html` | /shopping/home/best-dehumidifiers-uae/ |
| `posts/ionicride-robot-vacuums-preview.html` | this file + `posts/earlier/robot-vacuum.html` | /shopping/home/best-robot-vacuum-cleaners-uae/ (same URL as the draft already in GitHub) |

The three `earlier/` versions are superseded. Don't publish them. I haven't deleted them, so you can decide what to do with them.

## What changed in every guide
- Quick-answer box at the top showing which product suits which buyer.
- Every product section now has: why it's included, how it compares with its closest alternative, a spec table with the source of each figure, what you gain, what to accept, and who should buy or skip it.
- Specs were checked against manufacturer UAE pages, the official UAE distributor or the manual, or a named UAE retailer when no manufacturer data exists. Each figure is labelled with its source.
- All AED product prices, "indexed price" notes, discounts and "cheapest" claims are removed. The only AED figures left are the DEWA tariff in the calculator notes.
- Disclosure rewritten to match the links actually on the page: Noon buttons = affiliate links; Amazon buttons = search links with the `ionicride-21` tag.
- Product images are removed, because they were AI-drawn pictures of real products. The cover remains, labelled as an AI illustration that doesn't show the listed products.
- Calculators rebuilt: every input can be edited, example values are labelled, a written explanation of the result is added, and the electricity default (AED 0.30/kWh) is explained from the DEWA slab, fuel surcharge and VAT.
- SEO: new title, meta description, H1, canonical, Open Graph tags, and Article + BreadcrumbList + ItemList structured data. No ratings or reviews in the schema.
- Removed the "Back to all previews" link, the "Private draft" banners and the local preview links. Internal links now point to the final URLs.
- Mobile check: no sideways scrolling at 390 px width and no JavaScript errors; tables scroll inside their box.

## Conflicts I resolved
| Topic | Conflict | Decision |
|---|---|---|
| Levoit Core 300S CADR | 240 m³/h (US 300S-P page) vs 258 m³/h | 258 m³/h from the UAE distributor; the difference is explained on the page |
| Air purifier sizing | 2.7 m ceiling in one draft, 3 m in the other | One rule for all products: 2.7 m and 4 air changes/hour. The calculator lets readers change both |
| Philips 900 | Drafts implied it might have an app | AC0920/10 is the version without an app; the page says the app versions use other codes |
| Crownline MD-395 power | 320 W (listing) vs 420 W | 420 W from the manual |
| Dehumidifier lineup | Pro Breeze "12L Smart" and "Smart 30L" couldn't be verified | Dropped; kept the PB-18-AE, which has a UAE manual |
| Robot vacuum lineup | 10 different models across two drafts | Kept 6, one per job; dropped S20, S40, H40 and X20 Pro (overlap, or no verifiable UAE specs) |

## What still needs you (I couldn't do these from here)
1. **Amazon exact-product links.** I couldn't access Amazon.ae, so the Amazon buttons are tagged *search* links for the exact model. They're valid and will earn, but a direct product link usually converts better. Use SiteStripe to swap in `/dp/ASIN?tag=ionicride-21` links. The earlier robot vacuum draft had ASINs B0FLCLGZ2Z (D20 Ultra), B0GLFYWBD5 (Qrevo S Pro) and B0DRVK9TZ3 (X50 Ultra Complete), but I couldn't confirm which listings they open.
2. **Noon links.** Kept exactly as they were. I matched each one by its Noon item code, and I confirmed directly on Noon that N53353337A is the Xiaomi 4 Compact AC-M18-SC and N70106217V is the Philips AC0920/10. The other Noon pages didn't load, so tap each button once to check it opens the right model.
3. **Cover images.** `assets/air-purifiers/cover.webp` and `assets/dehumidifiers/cover.webp` weren't in the zip or the repo. The robot vacuum cover says "5 Best", but the guide now has 6. It also shows AI-drawn robots and docks, so regenerate it without a number and without product-like machines.
4. **Exact-model photos.** Only use photos you have permission for (for example, an affiliate program's image feed or the brand's media kit). Add one per product above its spec table.
5. **First-hand experience.** There's an HTML comment slot in each product section. If you actually own or have used any of these models, tell me what you noticed and I'll write it in your voice. I won't invent ownership.
6. **Dependencies before publishing.** The related links point to `/shopping/...` and `/utilities/...` pages that are still on unmerged GitHub branches. Publish those first, or remove the links.
7. **At publication:** delete the `noindex` line, then add the pages to the sitemap.
