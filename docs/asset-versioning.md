# IonicRide asset caching

Cloudflare Pages serves paths under `/assets/` with a 30-day browser cache. That rule does not cache HTML routes, so the initial tool snapshots in HTML and the title/metadata stay independently refreshable. Keep the Pages hostname noindex rules in `_headers`.

When changing any already published cached file, write the new bytes to a new filename (for example, `tools-shell.v2.css` instead of modifying `tools-shell.v1.css`) and update all HTML, CSS, or manifest references in the same commit. Version new styles, scripts and social cards from their first release. Leave older versions in place while cached HTML or shared links may still point to them. Do not use a cache-busting query string as a substitute for versioned filenames.

After deploying, check a versioned asset response on the custom domain for `Cache-Control: public, max-age=2592000`. Check the tool HTML separately to confirm it does not inherit this rule.
