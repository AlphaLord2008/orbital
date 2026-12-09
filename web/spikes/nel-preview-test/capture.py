#!/usr/bin/env python3
"""Capture and summarize the response headers of the NEL header test site.

    python3 -I capture.py https://<alias>-orbital-web.<account-subdomain>.workers.dev out.txt

One GET per path (body discarded, no cookies sent). A request that fails, or answers without a status
line, is retried (a version that was just uploaded can answer 404 for a few seconds); if it still
fails the script exits non-zero and prints "INCONCLUSIVE", never a table that could be misread.
Prints a table of the headers that matter and a verdict, and writes the raw headers to out.txt with
the host, the NEL report token, cf-ray and cookie values redacted. Review out.txt before committing it.
"""
import re
import subprocess
import sys
import time

base = sys.argv[1].rstrip("/")
out_path = sys.argv[2]
UA = "orbital-header-check"
paths = ["/", "/control/a.txt", "/detach-lower/a.txt", "/detach-upper/a.txt", "/nope-404"]
content_paths = ["/", "/control/a.txt", "/detach-lower/a.txt", "/detach-upper/a.txt"]
watch = ["x-nel-test-broad", "nel", "report-to", "set-cookie"]
TRIES = 6
WAIT = 5


def redact(text, host):
    text = text.replace(host, "<host>")
    text = re.sub(r"(?i)(\?s=)[^\"\s]+", r"\1<redacted>", text)
    text = re.sub(r"(?i)(cf-ray: )\S+", r"\1<redacted>", text)
    text = re.sub(r"(?im)^(set-cookie:).*$", r"\1 <redacted>", text)
    return text


def fetch(url):
    """Headers of one GET as text, or None when the request failed or had no HTTP status line."""
    r = subprocess.run(
        ["curl", "-sS", "-m", "20", "-o", "/dev/null", "-D", "-", "-A", UA, url],
        capture_output=True,
        text=True,
    )
    out = r.stdout.replace("\r", "").strip()
    if r.returncode != 0 or not out.startswith("HTTP/"):
        return None
    return out


def code(headers_text):
    return headers_text.split("\n")[0].split()[1]


host = re.sub(r"^https://", "", base)
raw = []
rows = []
failed = []
for p in paths:
    r = None
    for attempt in range(TRIES):
        r = fetch(base + p)
        # A just-uploaded version can answer 404 for a few seconds: retry content paths until 200.
        if r is not None and (p == "/nope-404" or code(r) == "200"):
            break
        time.sleep(WAIT)
    if r is None:
        failed.append(p)
        continue
    lines = r.split("\n")
    h = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            h.setdefault(k.strip().lower(), []).append(v.strip())
    rows.append((p, lines[0].strip(), {k: ("present" if k in h else "absent") for k in watch}))
    raw.append(f"$ curl -sS -o /dev/null -D - -A {UA} https://<host>{p}\n{r}\n")

text = redact("\n".join(raw), host)
with open(out_path, "w") as f:
    f.write(
        "# NEL header test capture. One GET per path; the host, the NEL report token, cf-ray and cookie values are redacted.\n\n"
        + text
    )
print(f"{'path':22}{'status':16}" + "".join(f"{k:20}" for k in watch))
for p, st, d in rows:
    print(f"{p:22}{st:16}" + "".join(f"{d[k]:20}" for k in watch))

# Conclusive only when the requests succeeded and the controls behave as designed.
by = {p: (st, d) for p, st, d in rows}
ok = not failed
if ok:
    ok = (
        all(by[p][0].split()[1] == "200" for p in content_paths)
        and by["/control/a.txt"][1]["x-nel-test-broad"] == "present"
        and by["/"][1]["nel"] == "present"
        and by["/control/a.txt"][1]["nel"] == "present"
        and by["/control/a.txt"][1]["report-to"] == "present"
    )
if not ok:
    print(
        "INCONCLUSIVE: a request failed, a content path did not return 200, or the control header or the "
        "host's NEL headers were not present on / and /control/a.txt. Do not read the detach paths."
        + (" No usable response for: " + ", ".join(failed) if failed else "")
    )
    sys.exit(1)
for lab, pth in (("lower", "/detach-lower/a.txt"), ("upper", "/detach-upper/a.txt")):
    d = by[pth][1]
    print(
        f"detach-{lab}: control header {'removed' if d['x-nel-test-broad'] == 'absent' else 'STILL PRESENT'}; "
        f"nel {'removed' if d['nel'] == 'absent' else 'present'}; "
        f"report-to {'removed' if d['report-to'] == 'absent' else 'present'}"
    )
