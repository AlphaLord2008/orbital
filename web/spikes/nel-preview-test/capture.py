#!/usr/bin/env python3
"""Capture and summarize the response headers of the NEL header test site.

    python3 -I capture.py https://<alias>-orbital-web.<account-subdomain>.workers.dev out.txt

One GET per path (body discarded, no cookies sent). Prints a table of the headers that matter and
writes the raw headers to out.txt with the host, the NEL report token and the cf-ray value redacted.
"""
import re
import subprocess
import sys

base = sys.argv[1].rstrip("/")
out_path = sys.argv[2]
UA = "orbital-header-check"
paths = ["/", "/control/a.txt", "/detach-lower/a.txt", "/detach-upper/a.txt", "/nope-404"]
watch = ["x-nel-test-broad", "nel", "report-to", "set-cookie"]


def redact(text, host):
    text = text.replace(host, "<host>")
    text = re.sub(r"(https://[a-z0-9.-]*nel\.cloudflare\.com/report/v4\?s=)[^\"]+", r"\1<redacted>", text)
    text = re.sub(r"(cf-ray: )\S+", r"\1<redacted>", text)
    return text


host = re.sub(r"^https://", "", base)
raw = []
rows = []
for p in paths:
    r = subprocess.run(
        ["curl", "-s", "-m", "20", "-o", "/dev/null", "-D", "-", "-A", UA, base + p],
        capture_output=True,
        text=True,
    ).stdout.replace("\r", "")
    lines = r.strip().split("\n")
    status = lines[0].strip()
    h = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            h.setdefault(k.strip().lower(), []).append(v.strip())
    rows.append((p, status, {k: ("present" if k in h else "absent") for k in watch}))
    raw.append(f"$ curl -s -o /dev/null -D - -A {UA} https://<host>{p}\n{r.strip()}\n")
text = redact("\n".join(raw), host)
with open(out_path, "w") as f:
    f.write(
        "# NEL header test capture. One GET per path; the host, the NEL report token and cf-ray are redacted.\n\n"
        + text
    )
print(f"{'path':22}{'status':16}" + "".join(f"{k:20}" for k in watch))
for p, st, d in rows:
    print(f"{p:22}{st:16}" + "".join(f"{d[k]:20}" for k in watch))
