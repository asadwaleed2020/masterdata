# IonicRide Grocery Saver — development branch
Status: prototype only. Limited Ministry commodity-level research sample is embedded in the preview (18 commodities, 14 retailer columns, 208 compatible price/pack entries); no exact-product/branch records imported. Do not merge to main or publish as live data until the source is verified.

## Scope
200 starter grocery comparison groups based on common household purchases (not a verified Ministry product inventory). Keep only frequently purchased essentials such as eggs, milk, rice, oil, poultry, vegetables and water. Within a group, match exact brand, pack size, variant and specification before comparing prices. For fresh goods, use matching origin/grade/specification when available.

Official source: https://www.moet.gov.ae/en/essential-goods-prices-platform
Open data policy: https://www.moet.gov.ae/en/open-data-policy
Terms: https://www.moet.gov.ae/en/web/guest/terms-of-use

The public dashboard at https://www.moet.gov.ae/en/web/guest/essential-goods-prices-platform was retrieved on 2026-12-08. It shows commodity/retailer price and package quantity, with dashboard data label 2026-11-13 and separate page update 2026-12-08 07:19:11 UAE time. These are historical summary values. Individual observation dates, exact product IDs and branch details are not available in the summary. The small research sample supports package-size filters and price-per-unit comparisons, not same-brand or same-branch baskets. A downloadable dataset/API and dataset-specific commercial reuse conditions remain unconfirmed. General open-data reuse policy and separate website copyright restrictions both need consideration. Do not treat the sample as a licensed feed. No automated requests to the government or retailers are enabled. Do not infer permission from public visibility.

## Import format
Create a CSV with these headers:
groupId,productId,productName,brand,packSize,channel,retailer,emirate,branch,price,observedAt,sourceUrl,rights,rightsEvidence

groupId must match a starter catalog ID downloaded from the preview. productId must be groupId followed by -- and a stable exact product identifier (barcode preferred). Use a different ID for each variant. observedAt is the observation date, not the import date. price is AED per exact pack, not a min/max category range. rights is own-observation, licensed-open-data or licensed-feed. rightsEvidence identifies the actual source and reuse basis. A label alone is not proof of permission. brand and packSize must be explicitly recorded from the original source. channel must be physical-branch, online or historical. Physical-branch observations require a specific branch; never infer it from a delivery area. Online and historical records must not be used as current physical-branch prices. The importer validates structure, not the truth of source evidence; review every observation before use. Older CSV files lacking these three columns must be reverified, not filled with guesses.

Run:
python3 tools/grocery-saver/import_prices.py catalog.json observations.csv observations.json

Open grocery-saver/index.html, import observations.json, and test filters and basket totals. Imports stay in browser memory. Do not commit private raw data, receipts or unlicensed datasets. No external requests are made by the importer.

## Release gates
- Confirm actual source, dataset terms, units and date fields.
- Verify sample product observations against the original source.
- Confirm branch identifiers and pack matches.
- Add automated source adapter only for a permitted machine-readable source.
- Test ingestion, data freshness, duplicates, missing prices and basket arithmetic.
- Add hosted cache/database and monitoring only after the data source is established.
- Remove noindex and integrate into site navigation only after launch approval.

## Refresh and test setup (2026-12-08)
- Public brand/branch interface: https://www.moet.gov.ae/en/essential-goods-prices-platform?_com_moet_market_analysis_dashboard_web_MarketAnalysisDashboardWebPortlet_INSTANCE_wpmd_mvcRenderCommandName=%2Fview%2Finspector-price-list&p_p_id=com_moet_market_analysis_dashboard_web_MarketAnalysisDashboardWebPortlet_INSTANCE_wpmd&p_p_lifecycle=0&p_p_mode=view&p_p_state=normal. It displays fields for product, brand, location, emirate and price but returned zero records to the browsing tool. Do not assume a retailer heading is a branch or populate brand from unrelated filter options.
- refresh_ministry.py parses the visible summary table only. It checks robots policy, source format, coverage, units and dashboard data date. It requires documented automation/reuse basis for network access and does not bypass blocks. Test with local HTML: python tools/grocery-saver/refresh_ministry.py --html fixture.html --output snapshot.json.
- GitHub Actions workflow includes parser tests and Chromium desktop/mobile checks on development branch pushes. Daily cron is 02:30 UTC / 06:30 UAE. Scheduled workflows run from the default branch only; this branch is not merged. The network job is gated on repository variable MOET_REUSE_BASIS and produces a private workflow artifact, not a public site update. A separate reviewed publishing integration is required; no live automatic update is currently active. Do not set the variable without verifying actual permissions.
- Direct source requests from the local execution environment failed DNS resolution; the parser is not yet validated against raw live Ministry HTML. Fixture tests are not evidence of successful live collection.

## Retailer-source research and 200-target expansion (2026-12-08)
- The HTML catalog now has 200 unique search targets in 12 categories; original 37 group IDs are preserved. These are requested product/pack specifications, not 200 verified SKUs or live prices. Download the catalog from the preview for imports.
- Government reference: https://www.moet.gov.ae/en/essential-goods-prices-platform. Keep retailer observations separately attributed to their actual retailer and observation date.
- LuLu: https://gcc.luluhypermarket.com/en-ae/termsAndConditions/ limits content copying/storage to personal, noncommercial use. Source automation not enabled. Representative product page: https://gcc.luluhypermarket.com/en-ae/al-rawabi-full-cream-fresh-milk-2-litres/p/7564/ . Search/category and individual listing prices may differ; no branch verified.
- Carrefour: https://www.carrefouruae.com/mafuae/en/helpcenter/topics/216-terms-and-conditions?articleId=4222 (copyright and trademark section restricts non-personal use without permission). Product-page example: https://www.carrefouruae.com/mafuae/en/full-fat-milk/al-rawabi-milk-ff-2l/p/11506 . Web location may be a delivery location rather than a physical branch; do not infer branch prices. Source automation not enabled.
- Union Coop: https://www.unioncoop.ae/term-of-use-union-coop-en ; representative product page https://www.unioncoop.ae/al-rawabi-milk-full-cream-2ltr-655990.html . Online delivery prices are distinct from physical branch observations; commercial data reuse not established. Source automation not enabled.
- Spinneys: representative product page https://www.spinneys.com/en-ae/catalogue/al-rawabi-full-cream-milk-2ltr_5426/ was not accessible in research browser. Nesto and Sharjah Coop: no verified machine-readable licensed feed. No automated source enabled.
- Brainy Prices free API: https://prices.brainy.ae/developers.html and https://prices.brainy.ae/data-license.html . Selective queries only, no systematic enumeration/bulk export. CC BY 4.0 covers own compilations only, not underlying third-party retailer data. Not a bulk catalog source.
- Open Prices: https://openfoodfacts.github.io/open-prices/guides/data/ (ODbL, attribution and share-alike conditions); potential permitted source if kept separate and compliant. Live UAE API queries could not be retrieved in research browser; UAE coverage/freshness unknown. No network integration enabled.
- Next viable path: own dated shelf/receipt observations (redact personal information; publish factual prices only), or a retailer-provided feed with documented commercial redistribution terms; open licensed price data if coverage proves sufficient. The browser import remains available for those sources. Do not put unverified or restricted price lists in a published dataset.
- Added synthetic browser tests for the 200-target count, import, complete basket rankings, stale prices and incomplete basket exclusion. Synthetic prices are test-only, not live observations. Check workflow result before claiming the updated tests pass.

## Expanded Ministry summary (8 Dec 2026)
All 18 commodity rows from the public summary were transcribed into the noindex development preview; 208 compatible price entries across 14 retailer columns. The dashboard data label is still 2026-11-13. One powdered milk entry reported in litres was quarantined; dry and canned goods and combined flour grades do not receive cheapest-product recommendations. These are not 200 verified exact SKUs. The Ministry lists the price platform under its Open Data menu and the general guidelines (https://www.moet.gov.ae/en/open-data-guidelines) allow reuse of open data with attribution, but the detailed dataset's commercial reuse scope is still unconfirmed. The public detailed page again returned no product rows. No request submitted. The reviewed snapshot integration can update a local noindex preview with `python tools/grocery-saver/apply_ministry_snapshot.py snapshot.json grocery-saver/index.html --reviewed`. The scheduled job is still gated and not active, and no production publication is enabled.

## Product illustrations
The catalogue can render small, lazy-loaded 256×256 WebP product-family illustrations. The manifest is `grocery-saver/product-images.js`; image files belong in `grocery-saver/images/`. The initial map is empty until the matching assets are transferred. Add the manifest and images in the same commit. The browser test checks referenced image files, file sizes and decoded dimensions when the manifest is populated. The test preview copies these assets as well. Images are generic product-type illustrations, not exact brands, pack sizes or price evidence. Unmapped products remain text-only. No production release is authorized by this change.
