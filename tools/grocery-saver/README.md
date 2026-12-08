# IonicRide Grocery Saver — development branch
Status: prototype only. Limited Ministry commodity-level research sample is embedded in the preview (11 commodities, 14 retailer columns, 85 non-missing price/pack examples); no exact-product/branch records imported. Do not merge to main or publish as live data until the source is verified.

## Scope
37 starter grocery comparison groups based on common household purchases (not a verified Ministry product inventory). Keep only frequently purchased essentials such as eggs, milk, rice, oil, poultry, vegetables and water. Within a group, match exact brand, pack size, variant and specification before comparing prices. For fresh goods, use matching origin/grade/specification when available.

Official source: https://www.moet.gov.ae/en/essential-goods-prices-platform
Open data policy: https://www.moet.gov.ae/en/open-data-policy
Terms: https://www.moet.gov.ae/en/web/guest/terms-of-use

The public dashboard at https://www.moet.gov.ae/en/web/guest/essential-goods-prices-platform was retrieved on 2026-12-08. It shows commodity/retailer price and package quantity, with dashboard data label 2026-11-13 and separate page update 2026-12-07 21:07:49 UAE time. These are historical summary values. Individual observation dates, exact product IDs and branch details are not available in the summary. The small research sample supports package-size filters and price-per-unit comparisons, not same-brand or same-branch baskets. A downloadable dataset/API and dataset-specific commercial reuse conditions remain unconfirmed. General open-data reuse policy and separate website copyright restrictions both need consideration. Do not treat the sample as a licensed feed. No automated requests to the government or retailers are enabled. Do not infer permission from public visibility.

## Import format
Create a CSV with these headers:
groupId,productId,productName,retailer,emirate,branch,price,observedAt,sourceUrl,rights,rightsEvidence

groupId must match a starter catalog ID downloaded from the preview. productId must be groupId followed by -- and a stable exact product identifier (barcode preferred). Use a different ID for each variant. observedAt is the observation date, not the import date. price is AED per exact pack, not a min/max category range. rights is own-observation, licensed-open-data or licensed-feed. rightsEvidence identifies the actual source and reuse basis. A label alone is not proof of permission.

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
