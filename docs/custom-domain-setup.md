# Custom domain for Web Alpha: setup instructions (owner-run; draft 2026-12-09)

> **Optional guide, not pursued for Web Alpha (owner decision 2026-12-10, Amendment A2).** Kept for a possible later move; the free `workers.dev` hosting is retained and NEL is disclosed instead. Nothing here is scheduled.

For the owner. **Nothing here has been done.** I do not buy domains, change DNS, touch the Cloudflare dashboard, upload or deploy; every step marked *owner* is yours. Context: ADR-0006 (hosting), the owner's decisions of 2026-12-09 (custom domain brought forward so WA-7 runs with NEL off; production `workers.dev` disabled after the custom domain is verified; no Worker script, no extra backend), `docs/validation/wa6/release-checklist-2026-12-09.md` §B1. Cloudflare facts below are from Cloudflare's Custom Domains and Network Error Logging pages as read on 2026-12-09; where a page was silent, this says **not stated**.

## 1. Decide the name (owner)

- **One hostname, no `www`.** Apex and subdomain both work, but `www` and the apex are separate hostnames; serving both needs a redirect rule and a proxied placeholder DNS record (Custom Domains page). Not needed for an Alpha.
- **HSTS scope matters.** `_headers` sends `Strict-Transport-Security: max-age=31536000; includeSubDomains`. A browser that receives it from `host.example` will force HTTPS for `host.example` **and every subdomain of it** for a year. If the site is served at an **apex** (`example.com`), that covers every subdomain of the domain (mail, other sites). Recommendation: a **dedicated domain for ORBITAL**, or a **dedicated subdomain** of a domain you already own (for example `orbital.<yourdomain>`), so the policy covers only ORBITAL. No HSTS preload is set and none is proposed.
- **Privacy.** This repository is public and the hostname will appear in it. Use a name that does not contain your personal name, and keep **WHOIS privacy** on at the registrar so registration details are not public.
- The name is also what the Deploy workflow, `docs/deploy.md` and the ADR will point at once chosen (§7).

## 2. Buy it (owner)

Any registrar works; Cloudflare Registrar makes the domain a Cloudflare zone automatically. I have not compared prices or availability. Do not give me registrar credentials.

## 3. Make it an active Cloudflare zone (owner; skip if bought through Cloudflare)

Add the domain in the Cloudflare dashboard, choose the Free plan, and change the nameservers at the registrar to the two Cloudflare gives you. Wait until the zone shows **Active**. A Custom Domain requires "an active Cloudflare zone" (Cloudflare docs). This is Cloudflare's standard onboarding; I did not re-read that page for this note.

## 4. Turn NEL off for the zone, before attaching the hostname (owner)

Cloudflare documents a **zone setting** for NEL: "the dashboard toggle or API (`PATCH /zones/{zone_id}/settings/nel`) to disable NEL for your zone", re-enable-able by any zone administrator. The dashboard label and location are **not stated** in the page I could read; look for Network Error Logging among the zone's settings. The API value to send is also **not stated**; use the dashboard. The default state for a new zone is **not stated** either, which is why §6 is mandatory. If the toggle does not remove the headers, the fallback is Cloudflare support's permanent opt-out (proposal only; it cannot be reversed by zone administrators).

Do this on the active zone **before** §5, so the hostname never serves NEL. If the setting cannot be found or changed until a hostname exists (not stated), keep one sitting: attach, turn it off, and do not open the address in a browser until §6 passes.

## 5. Attach the hostname to the existing Worker (owner)

Dashboard: **Workers & Pages → `orbital-web` → Settings → Domains & Routes → Add → Custom Domain**, enter the hostname, **Add Custom Domain** (path as quoted by Cloudflare's docs).

- Cloudflare creates the DNS record and an Advanced Certificate for the hostname **automatically**; no manual DNS step and no separate Advanced Certificate Manager subscription (Custom Domains page).
- The hostname must **not already have a CNAME** record, and the zone must be yours (docs).
- **This makes the hostname live immediately and it serves whatever the Worker is serving now**, the current production deployment (which still sends the Cross-Origin-Opener-Policy header until a new deployment is authorized). It does not need a new upload or deployment.
- **Order matters for NEL (§4):** a browser that receives the NEL policy keeps it for 7 days (`max_age` 604800), so **do not open the new address in a browser until §6 passes**. Use `curl` for the first look.
- Optional, later: declare the route in `wrangler.jsonc` (`"routes": [{ "pattern": "<hostname>", "custom_domain": true }]`) so the configuration is reproducible. I prepare that change (a draft PR) once the name is known. **Not stated** in the docs I read: whether a dashboard-created domain survives a later `wrangler` deployment that does not declare it; declaring it avoids the question.

## 6. Verify (owner runs; nothing needs a login). These are GET requests, the same form as the earlier NEL and COOP captures

```sh
HOST=<your hostname>
curl -sS -o /dev/null -D - -A orbital-header-check "https://$HOST/" | tr -d '\r'
curl -sS -o /dev/null -D - -A orbital-header-check "https://$HOST/nope-404" | tr -d '\r'
```

Expected: **no `nel` and no `report-to`** on either response; `content-security-policy`, `strict-transport-security`, `x-content-type-options`, `referrer-policy`, `permissions-policy` present; no `set-cookie`. `cross-origin-opener-policy` will still appear until a build without it is deployed (authorization needed). Repeat after a few minutes (settings can take time; not stated how long). Send me both outputs; they contain no secret (redact as `web/spikes/nel-preview-test/capture.py` does: the hostname, the value after `?s=` in any `report-to` line, `cf-ray` values and any cookie value). I record the result in a dated note; if `nel` or `report-to` is present, the host is not usable for WA-7 or for release.

## 7. After it is verified (Claude prepares; owner authorizes each step)

1. An ADR-0006 revision (custom domain; production host; `workers.dev` disabled) for your approval.
2. A draft PR re-pointing the Deploy workflow (`PROD_URL`, header checks, Lighthouse target), `docs/deploy.md` and the RC procedure at the custom domain, and declaring the route. The Version URLs on `workers.dev` are not assumed to keep working once `workers_dev` is false (whether an explicit `preview_urls: true` works without it is **not established**).
3. `"workers_dev": false` in `wrangler.jsonc`, taking effect only with a deployment you authorize, and not while owner-operated device runs still depend on the preview host (EX-11).

## 8. Undo

Remove the hostname under Domains & Routes. Cloudflare's docs warn that deleting a Custom Domain **does not delete its certificate**: remove it under SSL/TLS → Edge Certificates (Custom Domains page). A browser that visited the hostname keeps HSTS for up to a year.

## Not established

How long the NEL setting takes to apply; the dashboard label and API value for it; whether `workers.dev` and a Custom Domain can coexist in any particular way beyond the current configuration (the Custom Domains page does not say); plan restrictions (none stated); whether a dashboard-created custom domain survives a later configuration-driven deployment.
