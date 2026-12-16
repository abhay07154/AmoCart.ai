"""Build a private snapshot from the original, checksum-pinned Kaggle archives."""

import csv
import hashlib
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile

from scripts.import_catalog import load_archive, price_in_paise


def build(folder):
    amazon = load_archive(folder / "amazon-sales-v1.zip")
    flip = folder / "flipkart-products.zip"
    if (
        amazon["source"]["archive_sha256"]
        != "b787b92687373e7154c05045d942d502bb410c65f5c878cbae92c9668c5f2264"
        or hashlib.sha256(flip.read_bytes()).hexdigest()
        != "54a91fcd0b3d1923e3adb52c27e4dde557a7cd948dba066e3cb5bca542da1b9f"
    ):
        raise ValueError("Source version mismatch")
    for item in amazon["products"]:
        image = (item["image_url"] or "").split("/images/I/")
        yield {
            "store": "Amazon",
            "name": item["name"],
            "paise": item["recorded_sale_price_paise"],
            "date": None,
            "url": "https://www.amazon.in/dp/" + item["id"],
            "image": "https://m.media-amazon.com/images/I/" + image[-1]
            if len(image) > 1
            else "",
        }
    with ZipFile(flip) as z, z.open("flipkart_com-ecommerce_sample.csv") as stream:
        for r in csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")):
            try:
                images = json.loads(r["image"]) or [""]
            except ValueError:
                images = [""]
            yield {
                "store": "Flipkart",
                "name": r["product_name"],
                "paise": price_in_paise(r["discounted_price"]),
                "date": r["crawl_timestamp"][:10],
                "url": r["product_url"].replace("http://", "https://"),
                "image": images[0].replace("http://", "https://"),
            }


if __name__ == "__main__":
    rows = list(build(Path(sys.argv[1])))
    dest = Path("instance/offers.json")
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(rows))
    print(len(rows), "source records")
    if sys.argv[2:] == ["--store"]:
        from flask import Flask

        from library_api import DDL
        from storage import Store

        db = Store(Flask(__name__), DDL)
        with db.transaction("snapshot") as run:
            added = run(
                "INSERT INTO snapshots VALUES (?,?) ON CONFLICT DO NOTHING",
                ("in-v1", dest.read_text()),
            ).rowcount
        print("Snapshot stored" if added else "Kept existing in-v1 snapshot")
