import argparse
import csv
import json
import os

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.join(ROOT_DIR, "modul_kebakaran_clean")
ST_DIR = os.path.join(BASE_DIR, "01_st_dbscan")
RF_DIR = os.path.join(BASE_DIR, "02_random_forest")
POSTGIS_DIR = os.path.join(BASE_DIR, "03_postgis")

CSV_ST_UTAMA = os.path.join(ST_DIR, "input_st_dbscan_785_titik_valid.csv")
CSV_ST_JAKBAR = os.path.join(ST_DIR, "input_st_dbscan_jakbar_225_titik_valid.csv")
CSV_RF_KEJADIAN = os.path.join(RF_DIR, "kejadian_kebakaran_kelurahan_2025_2026_full.csv")
CSV_HIDRAN_PRESISI = os.path.join(POSTGIS_DIR, "titik_hidran_jakbar_presisi.csv")

EVENT_COLUMNS = [
    "periode_data",
    "triwulan",
    "bulan",
    "wilayah",
    "kecamatan",
    "kelurahan",
    "alamat",
    "koordinat_x",
    "koordinat_y",
    "penyebab_bencana",
    "jumlah_sarana_yang_rusak",
    "jumlah_korban_meninggal",
    "jumlah_korban_luka",
    "jumlah_pengungsi",
    "jumlah_nilai_kerugian",
    "rusak_rumah_tinggal",
    "rusak_semi_permanen",
    "rusak_gedung",
    "rusak_gudang",
    "rusak_kios_ruko",
    "rusak_lainnya",
    "latitude",
    "longitude",
]

HIDRAN_COLUMNS = [
    "id_hidran",
    "kecamatan",
    "kelurahan",
    "nama_lokasi",
    "alamat",
    "tipe_hidran",
    "kategori_akses",
    "latitude",
    "longitude",
    "kondisi",
    "sumber_data",
    "tanggal_verifikasi",
    "jarak_ke_jalan_raya_m",
    "jalan_raya_terdekat",
    "akses_jalan_damkar",
]


def _read_json(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def _format_number(value):
    if value is None:
        return ""
    number = float(value)
    if number.is_integer():
        return str(int(number))
    return str(number)


def _normalize_number(value):
    if value is None or value == "":
        return ""
    try:
        return f"{float(value):.6f}"
    except (TypeError, ValueError):
        return str(value).strip().upper()


def _event_key(row):
    return (
        _normalize_number(row.get("periode_data")),
        str(row.get("kecamatan", "")).strip().upper(),
        str(row.get("kelurahan", "")).strip().upper(),
        str(row.get("alamat", "")).strip().upper(),
        _normalize_number(row.get("koordinat_x", row.get("latitude"))),
        _normalize_number(row.get("koordinat_y", row.get("longitude"))),
        str(row.get("penyebab_bencana", "")).strip().upper(),
    )


def build_event_row(item):
    latitude = round(float(item["latitude"]), 6)
    longitude = round(float(item["longitude"]), 6)
    return {
        "periode_data": int(item["periode_data"]),
        "triwulan": int(item["triwulan"]),
        "bulan": int(item["bulan"]),
        "wilayah": str(item.get("wilayah") or "JAKARTA BARAT").strip().upper(),
        "kecamatan": str(item.get("kecamatan") or "").strip().upper(),
        "kelurahan": str(item.get("kelurahan") or "").strip().upper(),
        "alamat": str(item.get("alamat") or "").strip(),
        "koordinat_x": latitude,
        "koordinat_y": longitude,
        "penyebab_bencana": str(item.get("penyebab_bencana") or "").strip().upper(),
        "jumlah_sarana_yang_rusak": str(item.get("jumlah_sarana_yang_rusak") or "").strip(),
        "jumlah_korban_meninggal": int(item.get("jumlah_korban_meninggal") or 0),
        "jumlah_korban_luka": int(item.get("jumlah_korban_luka") or 0),
        "jumlah_pengungsi": int(item.get("jumlah_pengungsi") or 0),
        "jumlah_nilai_kerugian": int(item.get("jumlah_nilai_kerugian") or 0),
        "rusak_rumah_tinggal": int(item.get("rusak_rumah_tinggal") or 0),
        "rusak_semi_permanen": int(item.get("rusak_semi_permanen") or 0),
        "rusak_gedung": int(item.get("rusak_gedung") or 0),
        "rusak_gudang": int(item.get("rusak_gudang") or 0),
        "rusak_kios_ruko": int(item.get("rusak_kios_ruko") or 0),
        "rusak_lainnya": int(item.get("rusak_lainnya") or 0),
        "latitude": latitude,
        "longitude": longitude,
    }


def append_events(path, rows):
    if not rows:
        return 0
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            fieldnames = reader.fieldnames or EVENT_COLUMNS
            existing = list(reader)
    else:
        fieldnames = EVENT_COLUMNS
        existing = []

    seen = {_event_key(row) for row in existing}
    added = 0
    for row in rows:
        key = _event_key(row)
        if key in seen:
            continue
        existing.append({column: row.get(column, "") for column in fieldnames})
        seen.add(key)
        added += 1

    with open(path, "w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(existing)
    return added


def replace_hidran(path, rows):
    if not rows:
        return 0
    fieldnames = HIDRAN_COLUMNS
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle)
            fieldnames = reader.fieldnames or HIDRAN_COLUMNS

    output = []
    for item in rows:
        output.append({
            column: "" if item.get(column) is None else str(item.get(column)).strip()
            for column in fieldnames
        })

    with open(path, "w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(output)
    return len(output)


def main():
    parser = argparse.ArgumentParser(description="Sinkronkan data JAKSI ke dataset pemodelan kebakaran.")
    parser.add_argument("--kejadian-json", required=True, help="Berkas JSON kejadian belum dimodelkan.")
    parser.add_argument("--hidran-json", required=True, help="Berkas JSON seluruh titik hidran presisi.")
    args = parser.parse_args()

    raw_events = _read_json(args.kejadian_json)
    raw_hidran = _read_json(args.hidran_json)
    event_rows = [build_event_row(item) for item in raw_events]

    added_utama = append_events(CSV_ST_UTAMA, event_rows)
    added_rf = append_events(CSV_RF_KEJADIAN, event_rows)
    added_jakbar = append_events(CSV_ST_JAKBAR, event_rows) if os.path.exists(CSV_ST_JAKBAR) else 0
    total_hidran = replace_hidran(CSV_HIDRAN_PRESISI, raw_hidran)

    print(
        f"[Sync JAKSI] {len(event_rows)} kejadian input diproses; "
        f"baris baru: ST utama {added_utama}, RF {added_rf}, subset Jakbar {added_jakbar}"
    )
    print(f"[Sync JAKSI] {total_hidran} titik hidran presisi JAKSI disinkronkan ke CSV pemodelan")


if __name__ == "__main__":
    main()
