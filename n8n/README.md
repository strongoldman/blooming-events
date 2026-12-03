# n8n automations (backup copies)

The live versions run in the Blooming Events n8n Cloud account. These files are copies, kept so they can be
restored if anything happens to that account. Private parts are replaced with placeholders.

| File | What it does | Called by |
|---|---|---|
| `new-enquiry-alert.json` | Emails the team every new enquiry, and the client a copy with their reference | `src/lib/n8n.ts` → `N8N_WEBHOOK_URL` |
| `staff-password-reset.json` | Emails a team member a one-use link to choose a new password (1 hour) | `src/lib/auth.ts` → `N8N_RESET_WEBHOOK_URL` |
| `staff-invite.json` | Emails a new team member their one-use join link (7 days), sent when the admin invites them | `src/pages/admin/index.astro` → `N8N_INVITE_WEBHOOK_URL` |
| `daily-summary.json` | Morning email to the team: new, waiting, gone-quiet and upcoming enquiries | `src/pages/api/cron/daily.ts` (Vercel Cron, 07:00 Nigeria) → `N8N_SUMMARY_WEBHOOK_URL` |

All four check the `x-blooming-secret` header against a SHA-256 of `N8N_SHARED_SECRET`, refuse anything else
(401), and do not keep records of successful runs, because those hold names, emails and live links.

## Restoring one

1. In n8n: **Create workflow → ⋯ → Import from file**, choose the file.
2. **Webhook node**: replace `REPLACE-with-a-long-random-path` with a new long random path. Put the node's
   production URL in `.env` and in Vercel as the matching setting from the table.
3. **"Secret … OK?" node**: replace `REPLACE_WITH_SHA256_OF_N8N_SHARED_SECRET` with the SHA-256 of the
   shared secret. In the project folder run:
   `node -e "process.loadEnvFile('.env');console.log(require('crypto').createHash('sha256').update(process.env.N8N_SHARED_SECRET).digest('hex'))"`
4. Replace `team-inbox@example.com` (Gmail node "To", and `TEAM_INBOX` in the code node) with the business inbox.
5. Gmail nodes: choose the business Gmail credential (connect it in n8n if it is a new account).
6. Publish (activate) the workflow, then send one test from the website.

When a workflow is changed in n8n, refresh its copy here.
