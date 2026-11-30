# Shopping UAE — batch 1 foundation

## Scope
Development only. The hub, editorial method and design preview use noindex; no shopping URLs have been added to the sitemap. Do not deploy until review approval. Preserve earlier portal branches and reconcile newer main changes before release.

## Catalog
`shopping/data/catalog.json` is the public-data catalog, currently empty. One product ID per exact regional model/variant; differing bundles, sizes, warranties or regional versions must be separate or clearly distinguished. Each offer holds retailer product ID, official affiliate link, verified date, matching and link verification flags. Do not store credentials, account access tokens, API keys, bank details or private reports in Git. The JSON schema is in `shopping/data/catalog.schema.json`. Independently sourced specs and licensed independent photos can be reused across merchants. Amazon-specific advertising assets must only promote Amazon and must not be repurposed for Noon. Do not scrape Amazon Program Content. No static Amazon price/availability fields, and no Amazon price history/alerts without separate approval. Current prices default to retailer buttons until permitted data integration is configured.

## Generate article pages
Run `node scripts/build-shopping.mjs` from repo root after adding reviewed records. It emits static HTML for guides with status review/published, and noindex for review. Published guides require all picks with verified links and independently permitted product photos. Edit catalog, not generated cards; rebuild all guides when shared links change. Review images and product rights manually. Update sitemap only after final approval. The first guide will be travel luggage. No invented ASINs or links, mock rankings, or product claims are permitted in the live pages.

## Batches
1. Foundation and account checks.
2. First guide research and links (exact variants, evidence, 8–15 suitable products, genuine tracked links; only verified items).
3. First guide images and full editorial analysis, static article preview, QA.
4. Launch only on user approval. Then repeat one article per batch or small research groups.

## Affiliate disclosure
Use direct verified Special Links or official Noon links, rel=sponsored nofollow noopener, clear retailer names and affiliate disclosure above product buttons. No link cloaking or unapproved tracking. Confirm the site's registration and applicable program terms before publishing. Verify prices only from approved feeds and display required date/disclaimer if enabled in a future integration.