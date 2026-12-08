"""Build a searchable cheat sheet of EDS Service Category -> Service Component.

Usage: python3 build.py coverage.json OUTDIR
Writes OUTDIR/eds-service-cheat-sheet.html and OUTDIR/eds-service-cheat-sheet.csv.
Only category and component names/codes are used; eligibility flags are
contract-specific and are dropped.
"""
import csv
import html
import json
import re
import sys
from datetime import date
from pathlib import Path

from handbook.build_handbook import build as build_handbook

# Shop terms the portal does not use. (regex on component name, extra search words)
ALIASES = [
    (r"wheel bearing|wheel hub", "hub bearing hub assembly unit bearing wheel hub bearing"),
    (r"axle bearing", "hub bearing wheel bearing"),
    (r"cv axle|axle shaft|half shaft", "cv shaft half shaft halfshaft drive axle cv joint"),
    (r"\bac\b|a/c|compressor|condenser|evaporator", "ac a/c air conditioning air conditioner"),
    (r"control module, a/t|control module, cvt|modules - a/t|modules - cvt", "tcm transmission control module trans computer"),
    (r"ecm - engine control|pcm - powertrain", "engine computer ecu"),
    (r"body control", "bcm body computer"),
    (r"o2 sensor|oxygen", "oxygen sensor o2"),
    (r"maf", "mass air flow"),
    (r"tire pressure", "tpms"),
    (r"\babs\b|antilock", "anti-lock antilock abs"),
    (r"strut|shock", "shocks struts"),
    (r"lateral stabilizer|stabilizer", "sway bar stabilizer bar anti-roll"),
    (r"rack & pinion|steering gear", "steering rack"),
    (r"drive/propeller shaft|propeller", "driveshaft drive shaft"),
    (r"universal joint|u-joint", "u joint ujoint"),
    (r"diesel emissions fluid|\(def\)", "def scr urea diesel exhaust fluid adblue"),
    (r"particle filter|dpf", "dpf particulate filter"),
    (r"power window|window motor|window regulator", "window motor window regulator"),
    (r"door lock actuator", "door lock actuator lock motor"),
    (r"blower motor", "blower fan heater fan"),
    (r"radiator cooling fan|cooling fan", "cooling fan radiator fan"),
    (r"timing", "timing chain timing belt"),
    (r"catalytic", "cat converter"),
    (r"turbocharger|supercharger", "turbo supercharger"),
    (r"rear vision camera|back-up\s+camera", "backup camera reverse camera"),
    (r"radio|navigation|display", "infotainment head unit stereo screen"),
    (r"srs|air ?bag|restraint|clockspring|clock spring", "airbag air bag srs"),
    (r"alternator", "charging generator"),
    (r"starter", "starting motor"),
]


def norm(text):
    return re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()


def main():
    src, outdir = sys.argv[1], sys.argv[2]
    with open(src) as fh:
        data = json.load(fh)

    rows = []
    for group, kind in (("failureLossCodes", "Failure"), ("subletLossCodes", "Sublet")):
        for cat in data.get(group, []):
            category = cat.get("displayValue") or cat.get("description") or ""
            for lc in cat.get("lossCodes", []):
                comp = " ".join((lc.get("description") or "").split())
                extra = []
                for pat, words in ALIASES:
                    if re.search(pat, comp, re.I):
                        extra.append(words)
                rows.append({
                    "kind": kind,
                    "cat": category,
                    "comp": comp,
                    "code": lc.get("code", ""),
                    "aka": " ".join(extra),
                })

    with open(f"{outdir}/eds-service-cheat-sheet.csv", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["Type", "Service Category", "Service Component", "Code", "Also searched as"])
        for r in sorted(rows, key=lambda r: (r["kind"] != "Failure", r["cat"].lower(), r["comp"].lower())):
            w.writerow([r["kind"], r["cat"], r["comp"], r["code"], r["aka"]])

    for r in rows:
        r["hay"] = norm(" ".join([r["cat"], r["comp"], r["code"], r["aka"]]))

    payload = json.dumps(
        [[r["kind"], r["cat"], r["comp"], r["code"], r["aka"], r["hay"]] for r in rows],
        separators=(",", ":"),
    ).replace("</", "<\\/")

    page = TEMPLATE.replace("__DATA__", payload)
    page = page.replace("__COUNT__", str(len(rows)))
    page = page.replace("__DATE__", html.escape(date.today().strftime("%B %d, %Y")))
    with open(f"{outdir}/eds-service-cheat-sheet.html", "w") as fh:
        fh.write(page)
    catalog = [[r[k] for k in ("kind", "cat", "comp", "code", "aka")] for r in rows]
    snapshot = date.today().strftime("%B %d, %Y")
    build_handbook(Path(outdir) / "index.html", catalog, snapshot)
    print(f"{len(rows)} components written")


TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="EDS Parts">
<title>EDS Claims - Service Category Cheat Sheet</title>
<style>
  :root { --green:#1f8f4e; --green-soft:#e8f5ee; --ink:#1d2a24; --muted:#6b7a72; --line:#dfe6e2; --warn:#b3261e; }
  * { box-sizing:border-box; }
  body { margin:0; font:15px/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color:var(--ink); background:#f6f8f7; }
  header { background:#fff; border-bottom:1px solid var(--line); padding:20px 24px 16px; position:sticky; top:0; z-index:5; }
  h1 { margin:0 0 2px; font-size:20px; }
  .sub { color:var(--muted); font-size:13px; margin-bottom:12px; }
  .searchrow { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  #q { flex:1 1 420px; font-size:18px; padding:12px 14px; border:2px solid var(--green); border-radius:10px; outline:none; }
  #q:focus { box-shadow:0 0 0 4px rgba(31,143,78,.15); }
  select { font-size:15px; padding:11px 10px; border:1px solid var(--line); border-radius:10px; background:#fff; }
  #status { color:var(--muted); font-size:13px; margin-top:8px; }
  main { max-width:1100px; margin:0 auto; padding:18px 24px 60px; }
  .tips { background:#fff; border:1px solid var(--line); border-radius:12px; padding:14px 18px; margin-bottom:18px; font-size:14px; }
  .tips b { color:var(--green); }
  .group { background:#fff; border:1px solid var(--line); border-radius:12px; margin-bottom:14px; overflow:hidden; }
  .group h2 { margin:0; font-size:15px; padding:10px 16px; background:var(--green-soft); display:flex; justify-content:space-between; cursor:pointer; user-select:none; }
  .group h2 .n { color:var(--muted); font-weight:normal; }
  .group.dnu h2 { background:#fbeaea; color:var(--warn); }
  table { width:100%; border-collapse:collapse; }
  td { padding:8px 16px; border-top:1px solid var(--line); vertical-align:top; }
  tr:hover td { background:#fafcfb; }
  td.comp { font-weight:600; }
  td.code { color:var(--muted); font:12px ui-monospace, Menlo, Consolas, monospace; white-space:nowrap; width:1%; }
  td.copy { width:1%; white-space:nowrap; }
  .aka { display:block; font-weight:normal; color:var(--muted); font-size:12px; }
  mark { background:#fff2a8; padding:0 1px; border-radius:2px; }
  button.cp { font-size:12px; border:1px solid var(--line); background:#fff; border-radius:6px; padding:3px 8px; cursor:pointer; color:var(--muted); }
  button.cp:hover { border-color:var(--green); color:var(--green); }
  .collapsed table { display:none; }
  .empty { text-align:center; color:var(--muted); padding:40px 0; }
  .toast { position:fixed; bottom:20px; left:50%; transform:translateX(-50%); background:var(--ink); color:#fff; padding:8px 14px; border-radius:8px; font-size:13px; opacity:0; transition:opacity .2s; }
  .toast.show { opacity:1; }
  @media (max-width: 600px) { header { padding:12px 14px 10px; } h1 { font-size:16px; } .sub { display:none; } main { padding:12px 10px 40px; } td { padding:8px 10px; } td.code { display:none; } select { width:100%; } }
  .tips.hidden { display:none; }
  @media print { header { position:static; } .tips, button.cp, .searchrow select { display:none; } .collapsed table { display:table; } .group { break-inside:avoid-page; } }
</style>
</head>
<body>
<header>
  <h1>EDS Claims Center - Service Category Cheat Sheet</h1>
  <div class="sub">Where each part lives in "Select Service Category" and "Select Service Component". __COUNT__ components, pulled from the portal on __DATE__.</div>
  <div class="searchrow">
    <input id="q" type="search" placeholder="Type a part, e.g. hub bearing, water pump, tie rod..." autofocus autocomplete="off">
    <select id="cat"><option value="">All categories</option></select>
  </div>
  <div id="status"></div>
</header>
<main>
  <div class="tips" id="tips">
    <b>How to use:</b> type any part name. Words can be in any order and can be partial ("rad fan", "bearing left front").
    Common shop names work too: <i>hub bearing</i> finds Suspension &gt; Wheel Bearing / Wheel Hub, <i>TCM</i> finds Automatic Transmission &gt; Control Module, <i>sway bar</i> finds Lateral Stabilizer Rod.
    Click <b>Copy</b> to copy "Category &gt; Component".<br>
    <b>Can't find it?</b> Most categories end with a <i>Z Misc.</i> catch-all component. Avoid the red <i>z-(DO NOT USE)</i> category.
    Whether a part is covered depends on each contract; the portal still decides that.
  </div>
  <div id="out"></div>
</main>
<div class="toast" id="toast">Copied</div>
<script>
const ROWS = __DATA__;
const out = document.getElementById('out');
const q = document.getElementById('q');
const catSel = document.getElementById('cat');
const statusEl = document.getElementById('status');

const cats = [];
ROWS.forEach(r => { if (!cats.includes(r[1])) cats.push(r[1]); });
cats.forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = c; catSel.appendChild(o); });

function norm(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
function esc(s) { return s.replace(/[&<>"]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch])); }
function stem(w) { return w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w; }
function hi(text, words) {
  let s = esc(text);
  if (!words.length) return s;
  const re = new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'ig');
  return s.replace(re, '<mark>$1</mark>');
}

function render() {
  const words = norm(q.value).split(' ').filter(Boolean).map(stem);
  const only = catSel.value;
  document.getElementById('tips').classList.toggle('hidden', words.length > 0 || !!only);
  const hits = ROWS.filter(r => (!only || r[1] === only) && words.every(w => r[5].includes(w)));
  const groups = new Map();
  hits.forEach(r => { const k = r[0] === 'Sublet' ? r[1] + ' (sublet)' : r[1]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  const searching = words.length > 0 || !!only;
  let html = '';
  for (const [name, list] of groups) {
    list.sort((a, b) => a[2].localeCompare(b[2]));
    const dnu = /do not use/i.test(name) ? ' dnu' : '';
    html += `<section class="group${dnu}${searching ? '' : ' collapsed'}"><h2><span>${esc(name)}</span><span class="n">${list.length}</span></h2><table>`;
    for (const r of list) {
      const akaHit = words.length && words.some(w => norm(r[4]).includes(w) && !norm(r[1] + ' ' + r[2]).includes(w));
      const aka = akaHit ? `<span class="aka">matched shop name: ${hi(r[4], words)}</span>` : '';
      html += `<tr><td class="comp">${hi(r[2], words)}${aka}</td><td class="code">${esc(r[3])}</td><td class="copy"><button class="cp" data-c="${esc(r[1] + ' > ' + r[2])}">Copy</button></td></tr>`;
    }
    html += '</table></section>';
  }
  out.innerHTML = html || '<div class="empty">Nothing matched. Try fewer or shorter words (e.g. "bearing" instead of "bearings"), or check the Z Misc. item in the closest category.</div>';
  statusEl.textContent = searching
    ? `${hits.length} match${hits.length === 1 ? '' : 'es'} in ${groups.size} categor${groups.size === 1 ? 'y' : 'ies'}`
    : `${cats.length} categories. Click a category to open it, or start typing.`;
}

out.addEventListener('click', e => {
  const b = e.target.closest('button.cp');
  if (b) {
    navigator.clipboard.writeText(b.dataset.c).then(() => {
      const t = document.getElementById('toast'); t.textContent = 'Copied: ' + b.dataset.c; t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 1600);
    });
    return;
  }
  const h = e.target.closest('h2');
  if (h) h.parentElement.classList.toggle('collapsed');
});
q.addEventListener('input', render);
catSel.addEventListener('change', render);
render();
</script>
</body>
</html>
"""

if __name__ == "__main__":
    main()
