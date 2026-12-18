# OTIKON AWARD 2026 — Administrator User Guide

## Accessing the Admin Console
1. Sign in at `/login` with an `ADMIN` or `SUPER_ADMIN` account (seeded `otikon_admin` / `OtikonAdmin2026!`).
2. Change the seeded password immediately in `/profile` before deploying publicly.
3. Navigate to `/admin`. All admin routes and `/api/v1/admin/*` APIs verify server-side role authorization.

## Operational Workflows

### 1. Anime Discovery & Eligibility (`/admin/import`, `/admin/eligibility`, `/admin/anime`)
- Run seasonal, movie, OVA/ONA, special, continuing, or full 2026 imports from AniList (and MAL v2 if `MAL_CLIENT_ID` is set).
- Review `NEEDS_REVIEW` and `PROVISIONAL` titles in **Eligibility Review** to confirm 2026 release/episode dates and filter out delayed 2027 titles or recaps.

### 2. Community Suggestions & Nominations (`/admin/suggestions`, `/admin/nominations`)
- Review user-submitted suggestions and approve valid nominees directly onto the official ballot (or reject with an audit note).
- Add or remove official nominations with mandatory audit reasons.

### 3. Voting Management (`/admin/voting`)
- Configure the opening date and deadline (default: **January 25, 2027, 11:59 PM IST**).
- Open or close voting manually if needed and monitor private aggregate category participation. Administrators cannot edit votes or select winners.

### 4. Results Calculation & Publication (`/admin/results`)
- After voting closes, click **Calculate Snapshot** to compute exact totals, percentages (`votes / total * 100`), runner-up ranks, and shared winners for ties.
- Click **Publish Official Winners** to authorize public visibility on `/winners` and `/api/v1/awards/2026/results`.
