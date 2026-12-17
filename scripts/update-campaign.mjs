// Fetches campaign totals from Zeffy and writes them to campaign.json.
// Runs in GitHub Actions (see .github/workflows/update-campaign.yml).
// Only totals are written — no donor names, emails, or payment details.
//
// Needs two environment variables:
//   ZEFFY_API_KEY      — secret, stored in GitHub repo secrets
//   ZEFFY_CAMPAIGN_ID  — the campaign's UUID (not the URL slug)
//
// Run locally:  ZEFFY_API_KEY=... ZEFFY_CAMPAIGN_ID=... node scripts/update-campaign.mjs

import { writeFile } from "node:fs/promises";

const API = "https://api.zeffy.com/api/v1";
const { ZEFFY_API_KEY, ZEFFY_CAMPAIGN_ID } = process.env;

if (!ZEFFY_API_KEY || !ZEFFY_CAMPAIGN_ID) {
  console.error("Missing ZEFFY_API_KEY or ZEFFY_CAMPAIGN_ID");
  process.exit(1);
}

async function zeffy(path) {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${ZEFFY_API_KEY}` },
  });
  if (!res.ok) throw new Error(`Zeffy ${path} -> HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

// 1. Campaign: amount raised and goal (Zeffy reports cents)
const campaign = await zeffy(`/campaigns/${ZEFFY_CAMPAIGN_ID}`);

// 2. Donors: unique contacts with a successful, non-fully-refunded payment
const donors = new Set();
let cursor = null;
do {
  const params = new URLSearchParams({ campaign: ZEFFY_CAMPAIGN_ID, status: "succeeded", limit: "100" });
  if (cursor) params.set("starting_after", cursor);
  const page = await zeffy(`/payments?${params}`);
  for (const p of page.data) {
    if (p.refund_status === "full") continue;
    donors.add(p.contact ?? p.id);
  }
  cursor = page.has_more ? page.next_cursor : null;
} while (cursor);

const totals = {
  raised: Math.round((campaign.volume ?? 0) / 100),
  goal: Math.round((campaign.goal_amount ?? campaign.target ?? 0) / 100),
  donors: donors.size,
};

await writeFile(new URL("../campaign.json", import.meta.url), JSON.stringify(totals, null, 2) + "\n");
console.log("Wrote campaign.json:", totals);
