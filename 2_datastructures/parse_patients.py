
import time
import xml.etree.ElementTree as ET

import pandas as pd

XML_PATH = "/mnt/user-data/uploads/patients.xml"
CSV_CACHE = "/home/claude/ex1/outputs/patients.csv"


def parse_patients(xml_path: str) -> pd.DataFrame:

    records = []
    for event, elem in ET.iterparse(xml_path, events=("end",)):
        if elem.tag == "patient":
            age = elem.get("age")
            gender = elem.get("gender")
            name = elem.get("name")
            records.append(
                {
                    "name": name,
                    "age": float(age) if age is not None else None,
                    "gender": gender,
                }
            )
            elem.clear()

    return pd.DataFrame.from_records(records)


if __name__ == "__main__":
    t0 = time.time()
    df = parse_patients(XML_PATH)
    print(f"Parsed {len(df):,} patient records in {time.time() - t0:.2f}s")
    df.to_csv(CSV_CACHE, index=False)
    print(f"Cached to {CSV_CACHE}")
