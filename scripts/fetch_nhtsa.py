#!/usr/bin/env python3
"""Fetch Subaru recalls and service bulletins from NHTSA into handbook/nhtsa.json.

Sources (public, no key, documented on nhtsa.gov "Datasets and APIs"):
- Recalls: the recall flat file static.nhtsa.gov/odi/ffdd/rcl/FLAT_RCL_POST_2010.zip
  (layout: static.nhtsa.gov/odi/ffdd/rcl/RCL.txt), one row per campaign, model
  and year. Each campaign's short subject and PDF come from
  api.nhtsa.gov/safetyIssues/byNhtsaId.
- Service bulletins and warranty extensions: the manufacturer communications
  flat files static.nhtsa.gov/odi/ffdd/tsbs/TSBS_RECEIVED_<period>.zip, one row
  per document, model and year, filtered to Subaru TSB numbers (NN-NNN-YY).
  Each bulletin's PDF is NHTSA's MC-<id>-0001.pdf when that file exists, and
  otherwise comes from api.nhtsa.gov/safetyIssues/byNhtsaId.

nhtsa.gov blocks a client that calls it quickly, so every request runs one at
a time with a pause, and details already in the previous nhtsa.json are reused:
a weekly run only looks up new documents. The file is rewritten only when the
data changed, and the run fails (exit 1, file untouched) when NHTSA returns
too little.

Usage: python3 scripts/fetch_nhtsa.py [--out handbook/nhtsa.json]
Standard library only.
"""
import argparse
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import zipfile
from datetime import date, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.nhtsa.gov"
STATIC = "https://static.nhtsa.gov/odi"
TSB_FLAT = STATIC + "/ffdd/tsbs/TSBS_RECEIVED_{}.zip"
RCL_FLAT = STATIC + "/ffdd/rcl/FLAT_RCL_POST_2010.zip"
FIRST_YEAR = 2010
UA = os.environ.get("NHTSA_USER_AGENT", "Mozilla/5.0 (compatible; handbook-updater/1.0)")
PAUSE = 0.8  # seconds between requests to nhtsa.gov
# Floors that catch an outage or an empty file. Real counts are far higher.
MIN_RECALLS, MIN_BULLETINS = 40, 500

# NHTSA model name -> handbook model id. First match wins.
MODEL_MAP = [
    ("STI", "sti"), ("WRX", "wrx"), ("CROSSTREK", "crosstrek"), ("IMPREZA", "impreza"),
    ("FORESTER", "forester"), ("OUTBACK", "outback"), ("LEGACY", "legacy"), ("ASCENT", "ascent"),
    ("BRZ", "brz"), ("SOLTERRA", "solterra"), ("TRAILSEEKER", "trailseeker"),
    ("UNCHARTED", "uncharted"), ("BAJA", "baja"), ("TRIBECA", "tribeca"),
]
TSB_NUMBER = re.compile(r"^(\d{2}-\d{1,3}-\d{2})(R\d*)?\b")
EXTENSION = re.compile(
    r"warranty extension|extended warranty|\bextend\w*\b[^.]{0,80}\bwarranty|warranty coverage[^.]{0,40}\bextend",
    re.I)
ASCII = {"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-", "\u00a0": " "}


def log(msg):
    print(msg, file=sys.stderr, flush=True)


_last_call = [0.0]


def request(url, method="GET"):
    """Every NHTSA request goes through here, one at a time with a pause:
    nhtsa.gov's firewall blocks a client that sends requests quickly."""
    time.sleep(max(0.0, _last_call[0] + PAUSE - time.monotonic()))
    _last_call[0] = time.monotonic()
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, "Accept": "*/*"})
    return urllib.request.urlopen(req, timeout=180)


def download(url):
    for attempt in range(4):
        try:
            with request(url) as resp:
                return resp.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            if attempt == 3:
                raise
            time.sleep(5 * 2 ** attempt)
    return b""


def exists(url):
    for attempt in range(3):
        try:
            with request(url, "HEAD"):
                return True
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return False
            if err.code == 403 and "/ffdd/" not in url:
                return False  # static.nhtsa.gov answers 403 for some missing PDFs
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(2 * (attempt + 1))
    return False


def api(path):
    """One paced call to api.nhtsa.gov. Raises after repeated refusals."""
    waits = (30, 90, 240)
    for attempt in range(len(waits) + 1):
        try:
            with request(API + path) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            if err.code == 404:
                return {}
            if attempt == len(waits):
                raise RuntimeError(f"api.nhtsa.gov refused {path}: HTTP {err.code}") from err
            log(f"api: HTTP {err.code}, waiting {waits[attempt]}s")
        except (urllib.error.URLError, TimeoutError, ConnectionError, json.JSONDecodeError) as err:
            if attempt == len(waits):
                raise RuntimeError(f"api.nhtsa.gov failed {path}: {err}") from err
        time.sleep(waits[attempt])
    return {}


def model_id(name):
    up = (name or "").upper()
    return next((mid for key, mid in MODEL_MAP if key in up), None)


def clean(text):
    text = "".join(ASCII.get(c, c) for c in (text or ""))
    text = re.sub(r"\s+", " ", text).strip().strip('"').strip()
    return text.encode("ascii", "ignore").decode()


def ranges(years):
    """{2014,2015,2016,2018} -> [[2014,2016],[2018,2018]]"""
    out = []
    for y in sorted(years):
        if out and y == out[-1][1] + 1:
            out[-1][1] = y
        else:
            out.append([y, y])
    return out


def iso(text):
    """'20210415' or '2021-04-15T04:00:00Z' -> '2021-04-15'."""
    text = (text or "").strip()
    for fmt, part in (("%Y%m%d", text[:8]), ("%Y-%m-%d", text[:10])):
        try:
            return datetime.strptime(part, fmt).date().isoformat()
        except ValueError:
            continue
    return ""


def models_field(pairs):
    by = {}
    for mid, year in pairs:
        by.setdefault(mid, set()).add(year)
    return {mid: ranges(ys) for mid, ys in sorted(by.items())}


def subaru_rows(blob, make_col):
    """Split rows of a zipped tab-delimited NHTSA flat file whose make is SUBARU."""
    with zipfile.ZipFile(io.BytesIO(blob)) as zf:
        for member in zf.namelist():
            with zf.open(member) as fh:
                for raw in io.TextIOWrapper(fh, encoding="cp1252", errors="replace", newline=""):
                    if "SUBARU" not in raw.upper():
                        continue
                    f = raw.rstrip("\r\n").split("\t")
                    if len(f) > make_col and f[make_col].strip().upper() == "SUBARU":
                        yield f


def year_of(text, first, last):
    try:
        y = int(text)
    except ValueError:
        return 0
    return y if first <= y <= last else 0


# ---------- recalls ----------

def recall_rows(last_year):
    log("recalls: downloading flat file")
    groups = {}
    for f in subaru_rows(download(RCL_FLAT), 2):
        if len(f) < 23 or f[10].strip() != "V":
            continue
        year, mid = year_of(f[4], FIRST_YEAR, last_year), model_id(f[3])
        if not year or not mid:
            continue
        camp = f[1].strip()
        g = groups.setdefault(camp, {"pairs": set(), "components": set(), "row": f})
        g["pairs"].add((mid, year))
        g["components"].add(clean(f[6]).split(":")[0])
    items = []
    for camp, g in groups.items():
        f = g["row"]
        items.append({
            "kind": "recall",
            "ref": clean(f[5]),
            "nhtsa": camp,
            "short": camp[:3] + "-" + camp[3:6],
            "date": iso(f[15]),
            "component": "; ".join(sorted(c for c in g["components"] if c)),
            "summary": sentence_case(clean(f[19])),
            "consequence": sentence_case(clean(f[20])),
            "remedy": sentence_case(clean(f[21])),
            "models": models_field(g["pairs"]),
        })
    return items


def sentence_case(text):
    """Old NHTSA records are ALL CAPS; make them readable."""
    letters = [c for c in text if c.isalpha()]
    if not letters or sum(c.isupper() for c in letters) < len(letters) * 0.8:
        return text
    out = re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m.group(1) + m.group(2).upper(), text.lower())
    return re.sub(r"\bsubaru\b", "Subaru", out)


def pick_recall_pdf(docs):
    for want in ("Defect Notice 573", "Owner Notification", "Recall Acknowledgement", "Remedy Instructions"):
        for d in docs:
            if want.lower() in (d.get("summary") or "").lower() and d.get("url"):
                return d["url"]
    return next((d["url"] for d in docs if d.get("url")), "")


def recall_detail(camp):
    data = api(f"/safetyIssues/byNhtsaId?nhtsaId={camp}&filter=issueType&filterValue=recalls")
    recs = [m for r in data.get("results", []) for m in r.get("recalls", [])]
    if not recs:
        return {"title": "", "pdf": ""}
    m = recs[0]
    return {"title": clean(m.get("subject")), "pdf": pick_recall_pdf(m.get("associatedDocuments") or [])}


# ---------- service bulletins ----------

def tsb_periods(this_year):
    names = []
    for start in range(FIRST_YEAR, this_year + 1, 5):
        for end in range(min(start + 4, this_year), start - 1, -1):
            if exists(TSB_FLAT.format(f"{start}-{end}")):
                names.append(f"{start}-{end}")
                break
    if not names:
        raise SystemExit("FAIL: no TSB flat files found on static.nhtsa.gov")
    return names


def bulletin_items(periods, last_year):
    groups = {}
    for period in periods:
        log(f"bulletins: downloading {period}")
        for f in subaru_rows(download(TSB_FLAT.format(period)), 7):
            if len(f) < 14 or f[6].strip() != "Service Bulletin/Repair Instructions":
                continue
            m, mid = TSB_NUMBER.match(f[3].strip()), model_id(f[8])
            year = year_of(f[9], FIRST_YEAR, last_year)
            if not m or not mid or not year:
                continue
            g = groups.setdefault(m.group(1), {"docs": {}, "pairs": set(), "components": set()})
            g["pairs"].add((mid, year))
            if clean(f[10]):
                g["components"].add(clean(f[10]))
            summary = sentence_case(clean("\t".join(f[13:])))
            doc = g["docs"].setdefault(f[0].strip(), {
                "id": f[0].strip(), "received": iso(f[2]), "ref": m.group(1) + (m.group(2) or ""), "summary": ""})
            if len(summary) > len(doc["summary"]):
                doc["summary"] = summary
    items = []
    for base, g in groups.items():
        latest = max(g["docs"].values(), key=lambda d: (d["received"], d["id"]))
        text = " ".join(d["summary"] for d in g["docs"].values())
        items.append({
            "kind": "extension" if EXTENSION.search(text) else "tsb",
            "ref": latest["ref"],
            "base": base,
            "nhtsa": latest["id"],
            "date": latest["received"],
            "component": "; ".join(sorted(g["components"])),
            "summary": latest["summary"],
            "models": models_field(g["pairs"]),
        })
    return items


def bulletin_pdf(item):
    guess = f"{STATIC}/tsbs/{item['date'][:4]}/MC-{item['nhtsa']}-0001.pdf"
    return guess if exists(guess) else ""


def bulletin_pdf_api(nhtsa_id):
    data = api(f"/safetyIssues/byNhtsaId?nhtsaId={nhtsa_id}&filter=issueType&filterValue=manufacturerCommunications")
    for r in data.get("results", []):
        for m in r.get("manufacturerCommunications", []):
            for d in m.get("associatedDocuments") or []:
                if d.get("url"):
                    return d["url"]
    return ""


# ---------- main ----------

def dump(doc):
    """One item per line, keys sorted: small, readable diffs."""
    def enc(v):
        return json.dumps(v, sort_keys=True, ensure_ascii=True, separators=(",", ":"))
    head = ",\n".join(f"{enc(k)}:{enc(v)}" for k, v in sorted(doc.items()) if k != "items")
    body = ",\n".join(enc(i) for i in doc["items"])
    return "{" + head + ',\n"items":[\n' + body + "\n]}\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out", type=Path, default=ROOT / "handbook" / "nhtsa.json")
    parser.add_argument("--max-api", type=int, default=400,
                        help="API lookups per run; the rest wait for the next run (default 400)")
    args = parser.parse_args()
    today = date.today()
    last_year = today.year + 1
    old = json.loads(args.out.read_text()) if args.out.exists() else {}
    prev = {i["nhtsa"]: i for i in old.get("items", [])}

    recalls = recall_rows(last_year)
    log(f"recalls: {len(recalls)} Subaru campaigns")
    if len(recalls) < MIN_RECALLS:
        raise SystemExit(f"FAIL: only {len(recalls)} Subaru recalls in the flat file (expected {MIN_RECALLS}+)")
    bulletins = bulletin_items(tsb_periods(today.year), last_year)
    log(f"bulletins: {len(bulletins)} Subaru TSBs")
    if len(bulletins) < MIN_BULLETINS:
        raise SystemExit(f"FAIL: only {len(bulletins)} Subaru bulletins in the flat files (expected {MIN_BULLETINS}+)")

    # Carry over details found by earlier runs.
    for item in recalls + bulletins:
        old_item = prev.get(item["nhtsa"], {})
        item["pdf"] = old_item.get("pdf", "")
        if item["kind"] == "recall":
            item["title"] = old_item.get("title", "")
    budget = args.max_api
    todo = [b for b in bulletins if not b["pdf"]]
    log(f"bulletins: checking {len(todo)} PDF links on static.nhtsa.gov")
    for b in todo:
        b["pdf"] = bulletin_pdf(b)
    todo = [r for r in recalls if not r["pdf"] or not r["title"]]
    log(f"recalls: {len(todo)} to look up on api.nhtsa.gov")
    try:
        for r in todo[:budget]:
            r.update({k: v for k, v in recall_detail(r["nhtsa"]).items() if v})
        budget -= min(budget, len(todo))
        todo = [b for b in bulletins if not b["pdf"]]
        log(f"bulletins: {len(todo)} PDF links to look up on api.nhtsa.gov (budget {budget})")
        for b in sorted(todo, key=lambda b: b["date"], reverse=True)[:budget]:
            b["pdf"] = bulletin_pdf_api(b["nhtsa"])
    except RuntimeError as err:
        # Titles and PDF links are extras; the flat files carry the data. Next run retries.
        log(f"WARNING: stopped API lookups: {err}")

    items = sorted(recalls + bulletins, key=lambda i: (i["date"], i["kind"], i["nhtsa"]), reverse=True)
    counts = {k: sum(1 for i in items if i["kind"] == k) for k in ("recall", "tsb", "extension")}
    old_counts = old.get("counts", {})
    for k, n in counts.items():
        if old_counts.get(k, 0) > 20 and n < old_counts[k] * 0.8:
            raise SystemExit(f"FAIL: {k} count fell from {old_counts[k]} to {n}; refusing to overwrite")
    linked = sum(1 for i in items if i["pdf"])
    log(f"counts: {counts}; {linked} of {len(items)} have a PDF link")
    if old.get("items") == items:
        log("unchanged")
        return
    doc = {
        "updated": today.isoformat(),
        "counts": counts,
        "sources": {"recalls": RCL_FLAT, "bulletins": TSB_FLAT.format("<period>"),
                    "documents": API + "/safetyIssues/byNhtsaId"},
        "items": items,
    }
    args.out.write_text(dump(doc))
    log(f"wrote {args.out}")


if __name__ == "__main__":
    main()
