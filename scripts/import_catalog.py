"""Summarize the public Amazon Sales archive and export a noncommercial catalog."""

import argparse
import csv
import hashlib
import io
import json
import re
from collections import Counter
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

SOURCE = "https://www.kaggle.com/datasets/karkavelrajaj/amazon-sales-dataset"


def price_in_paise(value):
    value = value.removeprefix("₹").replace(",", "").strip()
    if not re.fullmatch(r"[0-9]{1,8}(?:\.[0-9]{1,2})?", value):
        return None
    amount = Decimal(value)
    return int(amount * 100) if 0 < amount <= 10_000_000 else None


def load_archive(path):
    products = {}
    rows_read = 0
    duplicates = 0
    with ZipFile(path) as archive, archive.open("amazon.csv") as entry:
        for row in csv.DictReader(io.TextIOWrapper(entry, encoding="utf-8-sig")):
            rows_read += 1
            asin = row["product_id"].strip()
            if not re.fullmatch(r"[A-Z0-9]{10}", asin):
                raise ValueError(f"Invalid product ID at row {rows_read}")
            if asin in products:
                duplicates += 1
                continue

            image = urlsplit(row["img_link"])
            approved_image = (
                image.scheme == "https"
                and image.netloc == "m.media-amazon.com"
                and image.path.startswith("/images/")
                and not image.query
                and not image.fragment
            )
            products[asin] = {
                "id": asin,
                "name": row["product_name"],
                "category": row["category"].split("|", 1)[0],
                "listed_price_paise": price_in_paise(row["actual_price"]),
                "recorded_sale_price_paise": price_in_paise(row["discounted_price"]),
                "currency": "INR",
                "image_url": row["img_link"] if approved_image else None,
            }

    if not products:
        raise ValueError("The archive does not contain any products")
    items = list(products.values())
    with path.open("rb") as source_file:
        checksum = hashlib.file_digest(source_file, "sha256").hexdigest()
    return {
        "source": {
            "name": "Amazon Sales Dataset by Karkavelraj Ajay",
            "url": SOURCE,
            "version": 1,
            "license": "CC BY-NC-SA 4.0",
            "archive_sha256": checksum,
        },
        "metrics": {
            "source_rows": rows_read,
            "unique_products": len(items),
            "duplicate_rows": duplicates,
            "categories": dict(sorted(Counter(item["category"] for item in items).items())),
            "products_with_sale_price": sum(item["recorded_sale_price_paise"] is not None for item in items),
            "products_with_approved_image_host": sum(item["image_url"] is not None for item in items),
        },
        "products": items,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, help="Write the normalized catalog to a new file")
    args = parser.parse_args()
    catalog = load_archive(args.archive)
    if args.output:
        with args.output.open("x", encoding="utf-8") as output:
            json.dump(catalog, output, ensure_ascii=False)
            output.write("\n")
    print(json.dumps({key: catalog[key] for key in ("source", "metrics")}, indent=2))


if __name__ == "__main__":
    main()
