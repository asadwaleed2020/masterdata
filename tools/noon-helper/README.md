# IonicRide Noon helper — phase 1 (local, human-assisted)

Requires Node.js 22+ on your Mac. From the repository root on the shopping branch:
```sh
cd tools/noon-helper
npm install
npx playwright install chromium
npm test
npm start
```
Sign in manually, open Campaigns > Everyday Campaign > Links, generate a link using Noon's own form and paste the product name, exact destination and generated public affiliate link into the terminal prompts. The helper validates URL shape and exports ~/.ionicride-noon/links.json. It does not automatically submit forms, scrape listings, or verify commission attribution. If Noon returns a different legitimate URL format, stop and review validation rather than bypass it. Cookies remain in ~/.ionicride-noon/browser; never upload that directory. Only share links.json after reviewing it.

Next phase: after confirming portal form labels, and that Noon permits the intended automated use, add assisted form filling with explicit confirmation, then optional MCP integration. No public deployment or external service required for this helper. No TinyFish usage.
