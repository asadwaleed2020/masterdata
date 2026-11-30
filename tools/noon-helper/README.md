# IonicRide Noon helper — phase 2

Local Playwright, no TinyFish. Requires Node 22+.
Run npm install, npx playwright install chromium, npm test, npm start.
Sign in at affiliates.noon.partners, open Campaigns > Everyday Campaign > Links. Enter product name and original UAE product URL in Terminal. The script fills Enter Link Name and Enter Page URL, asks you to review and confirm, then clicks Generate Link once. Confirm success in the browser and manually copy the link from the matching row into Terminal. No automatic clipboard extraction yet. Do not retry ambiguous submissions; check existing links first. Export remains ~/.ionicride-noon/links.json. Never share browser profile/cookies. URL format validation is not proof of attribution. Screenshot-derived selectors require a real browser test. Follow Noon terms and use manual workflow if automation is restricted.
