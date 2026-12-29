#!/usr/bin/env python3
"""Prepare a new Dictionary Journey release from an original, approved cumulative CSV.

Never publishes or commits by itself. Review git diff and merge a verified branch.
"""
import argparse
import csv
import datetime as dt
import io
import json
import pathlib
import unicodedata

FIELDS = ["term", "definition"]

def key(term):
    return unicodedata.normalize("NFC", term).strip().casefold()

def read_csv(path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != FIELDS:
            raise ValueError(f"{path}: expected exactly term,definition")
        rows = list(reader)
    seen = set()
    for i, row in enumerate(rows, 2):
        if set(row) != set(FIELDS) or any(not isinstance(row[x], str) or not row[x].strip() for x in FIELDS):
            raise ValueError(f"{path}:{i}: missing or extra field")
        if any(row[x].lstrip().startswith(("=", "+", "-", "@")) for x in FIELDS):
            raise ValueError(f"{path}:{i}: spreadsheet-formula-like cell; review before publishing")
        k = key(row["term"])
        if k in seen:
            raise ValueError(f"{path}:{i}: duplicate term {row['term']!r}")
        seen.add(k)
    if not rows:
        raise ValueError("Empty vocabulary")
    return rows

def csv_bytes(rows):
    s = io.StringIO(newline="")
    writer = csv.DictWriter(s, fieldnames=FIELDS, lineterminator="\r\n")
    writer.writeheader()
    writer.writerows(rows)
    return s.getvalue().encode("utf-8")

def release(root, csv_path, date, through, pages_recorded):
    manifest_path = root / "manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if date <= dt.date.fromisoformat(manifest["latest"]):
        raise ValueError("Release date must be later than the current latest; cannot overwrite history")
    if through > date:
        raise ValueError("Reflection-through date cannot be after release date")
    previous = manifest["releases"][0]
    if through < dt.date.fromisoformat(previous["through"]):
        raise ValueError("Reflection-through date cannot move backward")
    if not previous["pagesRecorded"] <= pages_recorded <= manifest["totalPages"]:
        raise ValueError("Page count must be within existing count and total")
    latest = root / "latest.csv"
    previous_path = root / previous["snapshot"]
    if latest.read_bytes() != previous_path.read_bytes():
        raise ValueError("latest.csv does not match previous snapshot; investigate before publishing")
    old_rows = read_csv(latest)
    old = {key(r["term"]): r for r in old_rows}
    if len(old) != previous["entries"]:
        raise ValueError("Manifest entry count disagrees with latest CSV")
    new_rows = read_csv(csv_path)
    new = {key(r["term"]): r for r in new_rows}
    removed = set(old) - set(new)
    changed = [old[k]["term"] for k in set(old) & set(new) if old[k] != new[k]]
    if removed or changed:
        raise ValueError(f"Existing entries were removed or changed; explicit review required. Removed={len(removed)}, changed={len(changed)}")
    additions = [r for r in new_rows if key(r["term"]) not in old]
    d = date.isoformat()
    relsnap = f"snapshots/{d}.csv"
    reladd = f"additions/{d}.csv"
    paths = [root / relsnap, root / reladd]
    if any(p.exists() for p in paths):
        raise ValueError("Dated files already exist; refusing to overwrite")
    # Prepare all content before modifying any release path.
    content = csv_bytes(new_rows)
    delta = csv_bytes(additions)
    record = {"date":d,"through":through.isoformat(),"entries":len(new_rows),"added":len(additions),
              "pagesRecorded":pages_recorded,"snapshot":relsnap,"additions":reladd,"previous":manifest["latest"]}
    manifest["latest"] = d
    manifest["releases"].insert(0, record)
    new_manifest = (json.dumps(manifest,ensure_ascii=False,indent=2)+"\n").encode("utf-8")
    paths[0].write_bytes(content)
    paths[1].write_bytes(delta)
    for dest, payload in [(latest,content),(manifest_path,new_manifest)]:
        temp = dest.with_suffix(dest.suffix+".tmp")
        temp.write_bytes(payload)
        temp.replace(dest)
    print(f"Prepared {d}: {len(new_rows)} entries, {len(additions)} new. Review changes before publication.")

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv",type=pathlib.Path)
    p.add_argument("--date",required=True,type=dt.date.fromisoformat)
    p.add_argument("--through",required=True,type=dt.date.fromisoformat)
    p.add_argument("--pages-recorded",required=True,type=int)
    p.add_argument("--root",type=pathlib.Path,default=pathlib.Path(__file__).resolve().parents[1]/"kappstudy"/"dictionary-journey")
    args=p.parse_args()
    release(args.root,args.csv,args.date,args.through,args.pages_recorded)
