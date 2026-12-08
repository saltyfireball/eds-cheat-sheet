"""Build the offline handbook from editable sources and a portal catalog."""
import argparse
import csv
import fnmatch
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PHOTO_KINDS = {"installed", "part", "good", "worn", "dash", "model"}
REQUEST_GROUPS = ["maintenance", "brakes", "suspension", "engine", "cvt", "electrical", "infotainment", "hvac",
                  "tires", "body", "recalls"]
REQUEST_TAGS = {"maintenance", "wear item", "known issue", "recall/campaign", "commonly declined"}


def table(name):
    with (HERE / (name + ".psv")).open(encoding="utf-8", newline="") as source:
        rows = list(csv.DictReader(source, delimiter="|"))
    if any(None in row or None in row.values() for row in rows):
        raise ValueError(f"Malformed row in {name}")
    if len({r["id"] for r in rows}) != len(rows):
        raise ValueError(f"Duplicate ID in {name}")
    return rows


def requests(model_ids):
    """Top customer requests (requests.psv). models: 'all' or model:YYYY-YYYY/YYYY, comma separated."""
    rows, sources = table("requests"), {r["id"] for r in table("reqsources")}
    for row in rows:
        spans = {}
        for pair in ([] if row["models"] == "all" else row["models"].split(",")):
            model, _, years = pair.partition(":")
            spans[model] = [[int(a), int(b or a)] for a, _, b in (y.partition("-") for y in years.split("/") if y)]
        row["models"] = spans
        row["ask"] = [q.strip() for q in row["ask"].split(";") if q.strip()]
        row["refs"] = row["refs"].split(",") if row["refs"] else []
        row["src"] = row["src"].split(",")
        if set(spans) - model_ids:
            raise ValueError(f"Invalid model in request {row['id']}")
        if row["group"] not in REQUEST_GROUPS or row["tag"] not in REQUEST_TAGS:
            raise ValueError(f"Invalid group or tag in request {row['id']}")
        if set(row["src"]) - sources:
            raise ValueError(f"Invalid source in request {row['id']}")
    return rows


def build(output, catalog=None, snapshot=None):
    data = {k: table(k) for k in ("parts", "models", "features", "issues", "photos")}
    if catalog is None:
        saved = json.loads((HERE / "eds.json").read_text())
        catalog, snapshot = saved["rows"], saved["date"]
    if not snapshot:
        raise ValueError("Missing catalog date")
    data["eds"], data["edsDate"] = catalog, snapshot
    for issue in data["issues"]:
        issue["applies"] = dict(pair.split(":") for pair in issue.pop("models").split(","))
    ids = {name: {r["id"] for r in data[name]} for name in ("parts", "models", "features")}
    for name in ("models", "features", "issues"):
        for row in data[name]:
            for field in ("parts", "features"):
                if field in row and set(row[field].split(",")) - ids[field]:
                    raise ValueError(f"Invalid {field} link in {row['id']}")
            if set(row.get("applies", {})) - ids["models"]:
                raise ValueError(f"Invalid model in {row['id']}")
    subjects = ids["parts"] | {"model:" + m for m in ids["models"]}
    for photo in data["photos"]:
        if photo["subject"] not in subjects:
            raise ValueError(f"Unknown photo subject {photo['subject']}")
        if photo["kind"] not in PHOTO_KINDS:
            raise ValueError(f"Unknown photo kind {photo['kind']}")
        if not (HERE / "photos" / photo["file"]).is_file():
            raise ValueError(f"Missing photo file {photo['file']}")
    data["requests"], data["reqSources"] = requests(ids["models"]), table("reqsources")
    data["edsLinks"] = {}
    for part in data["parts"]:
        patterns = part.pop("components").split(";") if part["components"] else []
        data["edsLinks"][part["id"]] = [
            idx for idx, row in enumerate(catalog) if row[1] == part["category"]
            and any(fnmatch.fnmatchcase(row[2], pattern) for pattern in patterns)
        ]
    script = "\n".join((HERE / file).read_text() for file in ("art.js", "bulletins.js", "app.js", "requests.js", "tools.js"))
    payload = json.dumps(data, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")
    page = (HERE / "shell.html").read_text().replace("__STYLE__", (HERE / "styles.css").read_text())
    page = page.replace("__APP__", script).replace("__CATALOG__", payload)
    # Generated NHTSA layer (scripts/fetch_nhtsa.py); the page still works without it.
    nhtsa = HERE / "nhtsa.json"
    if nhtsa.exists():
        blob = json.dumps(json.loads(nhtsa.read_text()), ensure_ascii=True, separators=(",", ":"))
        page = page.replace('<script type="application/json" id="catalog">',
                            '<script type="application/json" id="nhtsa">' + blob.replace("<", "\\u003c")
                            + '</script><script type="application/json" id="catalog">', 1)
    output.write_text(page, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path, nargs="?", default=ROOT / "index.html")
    args = parser.parse_args()
    build(args.output)
