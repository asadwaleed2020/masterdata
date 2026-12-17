# IonicRide reader accounts · preview setup

The Save button and Saved guides page work locally with no services. The login and
sync UI appear only when both the Google Web client ID and D1 database are bound.
No Gmail, calendar, contacts or Drive scopes are requested. Do not put a Google
client secret or account token in source control.

1. Create a separate **preview** D1 database. Apply `reader-db/0001-reader.sql`.
   Bind it to Cloudflare Pages **Preview** as `READER_DB`. Leave production unbound
   pending review. Database contents must never be copied from preview to live.
2. In Google Auth Platform, configure branding and the OAuth Web application client.
   Register the exact HTTPS origin of the branch preview under **Authorized JavaScript origins**.
   For the callback approach used here, no OAuth authorization-code redirect URI is needed.
   Use a test user in Google if the project is in testing. Set the public client ID
   as `READER_GOOGLE_CLIENT_ID` in Cloudflare Pages Preview. Redeploy the preview.
3. On preview, verify local save as a guest, Google sign-in, same-account sync in
   two browsers, another-account isolation, sign-out, and delete synced data.
   Allow sign-in only on the intended registered origin; keep automatic One Tap disabled.
4. Before production: review the current privacy notice and add what the new reader
   account stores (Google account ID, a list of page URLs/titles, hashed session tokens
   expiring after seven days), how to delete it, and how to request support.
   Configure distinct production D1 and Google origin bindings only after approval.
5. Newsletter and public comments are not enabled by the account endpoint. Before
   collecting email addresses, connect an opted-in newsletter service with confirmation
   and unsubscribe. Before comments, agree a moderation owner/policy and a review queue.

The signup UI loads Google's sign-in script only on the Saved guides page and only
after the configured service is detected. Local device storage and synced bookmarks
are independent lists. No personal data is stored in the install cache.
