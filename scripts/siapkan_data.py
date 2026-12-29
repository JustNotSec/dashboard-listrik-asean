"""Menyaring dataset energi Our World in Data menjadi data/listrik-asean.csv.

Cara pakai:
    1. Unduh https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv
    2. python3 scripts/siapkan_data.py owid-energy-data.csv
"""

import csv
import sys
from pathlib import Path

TAHUN_AWAL, TAHUN_AKHIR = 2000, 2024

NEGARA = {
    "Indonesia": "Indonesia",
    "Malaysia": "Malaysia",
    "Thailand": "Thailand",
    "Vietnam": "Vietnam",
    "Philippines": "Filipina",
    "Singapore": "Singapura",
    "Myanmar": "Myanmar",
    "Cambodia": "Kamboja",
    "Laos": "Laos",
    "Brunei": "Brunei",
    "East Timor": "Timor Leste",
}

# kolom di dashboard -> kolom di dataset asli
KOLOM = {
    "batu_bara_twh": "coal_electricity",
    "gas_twh": "gas_electricity",
    "minyak_twh": "oil_electricity",
    "air_twh": "hydro_electricity",
    "bioenergi_twh": "biofuel_electricity",
    "panas_bumi_twh": "other_renewable_exc_biofuel_electricity",
    "surya_twh": "solar_electricity",
    "angin_twh": "wind_electricity",
    "total_twh": "electricity_generation",
    "kwh_per_orang": "per_capita_electricity",
}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)

    urutan = list(NEGARA)
    with open(sys.argv[1], newline="", encoding="utf-8") as f:
        baris = [
            r
            for r in csv.DictReader(f)
            if r["country"] in NEGARA
            and TAHUN_AWAL <= int(r["year"]) <= TAHUN_AKHIR
            and r["electricity_generation"]
        ]
    baris.sort(key=lambda r: (urutan.index(r["country"]), int(r["year"])))

    tujuan = Path(__file__).resolve().parent.parent / "data" / "listrik-asean.csv"
    tujuan.parent.mkdir(exist_ok=True)
    with open(tujuan, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["negara", "tahun", *KOLOM])
        for r in baris:
            # Sel kosong berarti sumber itu tidak dilaporkan di negara tersebut.
            nilai = [r[asal] or "0" for asal in KOLOM.values()]
            w.writerow([NEGARA[r["country"]], r["year"], *nilai])

    print(f"{len(baris)} baris ditulis ke {tujuan}")


if __name__ == "__main__":
    main()
