# Amazon Creators API — preview diagnostic

Server-side only. Uses the documented 3.2 Login with Amazon token endpoint and catalog v1. Cloudflare Preview secrets: AMAZON_CLIENT_ID, AMAZON_CLIENT_SECRET; text: AMAZON_PARTNER_TAG, AMAZON_MARKETPLACE (www.amazon.ae). Never commit values. The fixed diagnostic at /api/shopping/amazon-check is restricted to the shopping branch alias and returns only status/count, not tokens or product content. The in-memory five-minute cooldown is per isolate, not a distributed rate limit. Remove this temporary endpoint or put it behind Cloudflare Access before any wider deployment.

Test the preview alias after deployment. A catalog 403 can indicate lack of eligibility or other permission problems; investigate in Associates Central. No price display or product persistence is enabled. Do not merge into production until live testing and license review. Rotate the previously disclosed credential before production.

Official reference: https://affiliate-program.amazon.co.uk/creatorsapi/docs/en-us/get-started/using-curl
