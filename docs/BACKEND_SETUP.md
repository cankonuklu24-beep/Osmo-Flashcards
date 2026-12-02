# Turning on Osmo's online features

Osmo works without any of this. Visitors study as guests and their progress stays in their browser.
Follow these steps when you want **accounts, cloud sync, publishing decks and reporting**.
Budget about 30 minutes for the first time. Everything here is free to start.

---

## 1. Create the Supabase project (database + logins + image storage)

1. Go to <https://supabase.com>, sign up with GitHub, and click **New project**.
2. Name it `osmo`, choose a strong database password (save it in a password manager), and pick the **Frankfurt (eu-central-1)** region (closest to Turkey).
3. Wait about 2 minutes while it sets up.

## 2. Create the tables

1. In the left sidebar, open **SQL Editor** → **New query**.
2. Open `supabase/schema.sql` from this repo, copy **all** of it, paste it in, and click **Run**.
3. You should see "Success. No rows returned". Under **Table Editor** you'll now see `profiles`, `user_workspaces`, `community_decks` and `deck_reports`.

## 3. Connect the website to it

1. In Supabase, open **Project Settings → API**.
2. In the project folder, copy `.env.example` to a new file named `.env` and fill in:
   ```
   VITE_SUPABASE_URL=   ← "Project URL"
   VITE_SUPABASE_ANON_KEY=   ← the "anon public" key
   ```
   The anon key is meant to be public. The database rules in `schema.sql` are what keep data safe.
   **Never** put the `service_role` key in the website.
3. Run `npm install` (this adds `@supabase/supabase-js`), then `npm run dev`. A **Sign in** button now appears in the top right.

## 4. Sign-in methods

**Email links** work straight away: people type their email and click the link they receive.

1. Open **Authentication → URL Configuration**. Set **Site URL** to your live address (e.g. `https://osmo.app`) and add `http://localhost:3000` under **Redirect URLs**.
2. Supabase's built-in email sender only sends a few emails per hour, which is fine for testing. Before launch, open **Authentication → Emails → SMTP Settings** and connect a free sender such as Resend or Brevo.

**Google sign-in** (optional, but most people prefer it):

1. Go to <https://console.cloud.google.com> → create a project → **APIs & Services → OAuth consent screen** (External, app name "Osmo").
2. Under **Credentials → Create credentials → OAuth client ID**, choose Web application. Under "Authorized redirect URIs" paste the callback URL shown in Supabase under **Authentication → Providers → Google**.
3. Paste the Google **Client ID** and **Client secret** into that same Supabase page and enable it.

## 5. Make yourself a moderator

1. Sign in once on the site so your account exists.
2. In Supabase **Table Editor → profiles**, find your row (match the id against **Authentication → Users**) and change `role` to `admin`. Do the same for your friend.

## 6. How publishing and moderation work right now

- When someone ticks **Publish to Community decks**, the deck goes into `community_decks` with status `pending`. Nobody else can see it yet.
- **To approve:** in Table Editor → `community_decks`, change `status` to `published`. To decline, set it to `rejected`.
- **Reports:** anyone signed in can report a published deck. After **3 reports** it is automatically set to `hidden` until you check it. Reasons are in the `deck_reports` table.
- If an owner edits a published deck, it goes back to `pending`, so people can't sneak changes past review.

Doing this by hand is fine for the first few hundred decks. The upgrades listed below take the work off you later.

## 7. Donations

Put your link in `.env` as `VITE_DONATE_URL=...`. Until then, the **Support** button shows "Donations open soon."

PayPal doesn't operate in Turkey, so choose a platform that can pay you some other way:
- **Patreon** pays creators outside the US by bank transfer through **Payoneer**. This is the safest choice from Turkey and supports one-off and monthly support.
- **Buy Me a Coffee** and **Ko-fi** mainly pay out through Stripe or PayPal. Check during sign-up whether Turkey is offered before you rely on them.

## 8. Going live

Deploy anywhere that runs `npm run build` and serves `dist/` (Vercel, Netlify and Cloudflare Pages are all free to start).
Add the same three `VITE_...` values in the host's **Environment variables** settings. Your `.env` file is not uploaded to GitHub, on purpose.

---

## Planned upgrades (not built yet)

| Idea | How it would work | Effort |
|---|---|---|
| **In-app review queue** | A Moderation tab that lists pending decks with Approve/Reject buttons instead of using Supabase's Table Editor. | Small |
| **Community review** | Trusted users (e.g. accounts older than 30 days with a 7-day streak) vote on pending decks. 3 approvals publish automatically. | Medium |
| **Automatic screening** | A Supabase Edge Function runs when a deck is submitted. It sends the text (and cover image) to a moderation API and auto-rejects obvious spam or abuse, so humans only review borderline decks. | Medium |
| **Discussion boards** ("subreddit") | Boards per language → threads → replies, with upvotes and the same report and hide rules. Uses the same accounts and tables pattern. | Large, best after accounts have real users |
| **Images on individual cards** | Same storage bucket as covers, one image per card (great for anatomy). | Small–medium |
