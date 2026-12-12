# ExcelDex feedback

The feedback page for ExcelDex. A Cloudflare Worker serves the form and turns each message into an issue in a private GitHub repository. It is built, tested and published separately from the website.

## Commands

Run these in this folder.

```bash
npm ci --ignore-scripts
npm test
npm run typecheck
npm run build     # checks the Worker bundles, without publishing
npm run deploy    # publishes the Worker
```

## Setup

Turn on two-factor sign-in for GitHub and Cloudflare first. Stay on the free plans.

1. Create a **private** repository for the feedback. Disable Actions, Wiki, Projects and Discussions, and keep Issues. Set its notifications to Ignore.
2. Create a GitHub App with only the **Issues: read and write** permission. Turn the webhook off and limit installation to your account. Install it on the feedback repository only.
3. Check your other GitHub Apps and remove any access they have to that repository.
4. In the App settings, generate a private key. Save it **outside any synced folder**, then convert it:

   ```bash
   openssl pkcs8 -topk8 -nocrypt -in downloaded-key.pem -out converted-key.pem
   ```

5. In Cloudflare, create a Turnstile widget for the Worker's address (`exceldex-feedback.<your-subdomain>.workers.dev`). Paste its site key into `data-sitekey` in `public/index.html`.
6. Sign in and publish: `npx wrangler login`, then `npm run deploy`.
7. Add the key from a file, so every line of it is kept (use Git Bash):

   ```bash
   npx wrangler secret put GITHUB_APP_PRIVATE_KEY < converted-key.pem
   ```

   Then add each of these with `npx wrangler secret put NAME`, pasting the value when asked:

   | Name | Value |
   | --- | --- |
   | `GITHUB_APP_ID` | The App's client ID |
   | `GITHUB_INSTALLATION_ID` | The number at the end of the installation's settings address |
   | `GITHUB_OWNER` | Your GitHub username |
   | `GITHUB_REPO` | The feedback repository's name |
   | `TURNSTILE_SECRET` | The widget's secret key |

8. Delete both key files, then run `npx wrangler logout`.

Until every secret is set, all messages are refused.

## Check after publishing

- A real message appears as an issue, and no email arrives for it.
- In the browser's network panel, nothing loads from another website before Submit.
- Turnstile works with no security policy errors in the browser console.
- Sending many messages quickly is refused.
- Cloudflare shows no payment card or paid plan, and no logs.

## Upkeep

- Review changes to this folder before publishing.
- Once a year, or if a key may have leaked: generate a new key, update the secret, delete the old key.
- If a key has leaked, also suspend the App. A pass already issued may work for up to an hour.
- To switch feedback off, disable the Worker in Cloudflare.
