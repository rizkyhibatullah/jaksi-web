import os
import json
import pickle
import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns
from scipy.spatial import cKDTree
from scipy.spatial.distance import cdist
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import (
    silhouette_score, precision_score, recall_score,
    f1_score, roc_auc_score, cohen_kappa_score, confusion_matrix
)
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import StratifiedKFold, cross_val_predict

# Kunci lokasi absolut folder agar selalu aman dijalankan di VS Code
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
base_dir = os.path.join(ROOT_DIR, "modul_kebakaran_clean")
out_dir = os.path.join(base_dir, "04_models_and_reports")
postgis_dir = os.path.join(base_dir, "03_postgis")
os.makedirs(out_dir, exist_ok=True)


def haversine_matrix_meter(lats1, lons1, lats2, lons2):
    r_bumi = 6371000.0
    p1 = np.radians(np.asarray(lats1, dtype=float))[:, None]
    p2 = np.radians(np.asarray(lats2, dtype=float))[None, :]
    dp = p2 - p1
    dl = np.radians(np.asarray(lons2, dtype=float))[None, :] - np.radians(np.asarray(lons1, dtype=float))[:, None]
    a = np.sin(dp / 2.0) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2.0) ** 2
    return 2.0 * r_bumi * np.arctan2(np.sqrt(a), np.sqrt(np.clip(1.0 - a, 0.0, 1.0)))


def latlon_ke_meter_lokal(lats, lons, lat_ref=-6.1683):
    """Proyeksi equirectangular lokal (meter) untuk percepatan pencarian cKDTree di Jakarta Barat."""
    r_bumi = 6371000.0
    x = np.radians(np.asarray(lons, dtype=float)) * r_bumi * np.cos(np.radians(lat_ref))
    y = np.radians(np.asarray(lats, dtype=float)) * r_bumi
    return np.column_stack([x, y])


# ==============================================================================
# 1. ST-DBSCAN KHUSUS JAKARTA BARAT (225 TITIK VALID PERIODE 2025-2026)
# ==============================================================================
df_st_all = pd.read_csv(os.path.join(base_dir, "01_st_dbscan", "input_st_dbscan_785_titik_valid.csv"))
df_st = df_st_all[df_st_all["wilayah"] == "JAKARTA BARAT"].copy().reset_index(drop=True)
df_st["tahun"] = df_st["periode_data"].astype(str).str[:4].astype(int)
df_st["time_index"] = (df_st["tahun"] - 2025) * 12 + df_st["bulan"]


def st_dbscan(coords_deg, times, eps1_deg=0.011, eps2_time=9, min_pts=10):
    n = len(coords_deg)
    dist_spatial = cdist(coords_deg, coords_deg, metric="euclidean")
    dist_temporal = np.abs(times[:, None] - times[None, :])
    adj = (dist_spatial <= eps1_deg) & (dist_temporal <= eps2_time)

    labels = np.full(n, -1, dtype=int)
    visited = np.zeros(n, dtype=bool)
    cluster_id = 0

    for i in range(n):
        if visited[i]:
            continue
        visited[i] = True
        neighbors = np.where(adj[i])[0]
        if len(neighbors) < min_pts:
            labels[i] = -1
        else:
            labels[i] = cluster_id
            queue = list(neighbors)
            idx = 0
            while idx < len(queue):
                q = queue[idx]
                if not visited[q]:
                    visited[q] = True
                    q_neighbors = np.where(adj[q])[0]
                    if len(q_neighbors) >= min_pts:
                        for nb in q_neighbors:
                            if nb not in queue:
                                queue.append(nb)
                if labels[q] == -1:
                    labels[q] = cluster_id
                idx += 1
            cluster_id += 1
    return labels


coords = df_st[["latitude", "longitude"]].values
times = df_st["time_index"].values
labels = st_dbscan(coords, times, eps1_deg=0.011, eps2_time=9, min_pts=10)

valid_mask = labels != -1
sil_score = silhouette_score(coords[valid_mask], labels[valid_mask])
df_st["cluster_st_dbscan"] = labels

print("=" * 72)
print(f"[1. ST-DBSCAN Jakarta Barat] Klaster: {len(set(labels[valid_mask]))} | "
      f"Noise: {int(np.sum(~valid_mask))} | Silhouette: {sil_score:.4f}")


# ==============================================================================
# 2. RANDOM FOREST BEBAS TARGET LEAKAGE (PIPELINE + PEMISAHAN FITUR & TARGET)
# ==============================================================================
df_demo = pd.read_csv(os.path.join(base_dir, "02_random_forest", "master_demografi_kelurahan_2022.csv"))
df_fire_kel = pd.read_csv(os.path.join(base_dir, "02_random_forest", "kejadian_kebakaran_kelurahan_2025_2026_full.csv"))
df_hidran_rekap = pd.read_csv(os.path.join(postgis_dir, "rekap_hidran_kelurahan_2024_bersih.csv"))
df_pos = pd.read_csv(os.path.join(postgis_dir, "inventaris_pos_pemadam_280_baris.csv"))

agg_2025 = df_fire_kel.groupby(["wilayah", "kecamatan", "kelurahan"]).agg(
    frek_kebakaran_2025_2026=("periode_data", "count"),
    korsleting_listrik=("penyebab_bencana", lambda x: (x.str.contains("LISTRIK", na=False)).sum()),
    total_rumah_semi_rusak=("rusak_rumah_tinggal", lambda s: s.sum() + df_fire_kel.loc[s.index, "rusak_semi_permanen"].sum()),
    total_ruko_gedung_rusak=("rusak_kios_ruko", lambda s: s.sum() + df_fire_kel.loc[s.index, "rusak_gedung"].sum() + df_fire_kel.loc[s.index, "rusak_gudang"].sum()),
    total_kerugian_rp=("jumlah_nilai_kerugian", "sum"),
    lat_centroid=("latitude", "mean"),
    lon_centroid=("longitude", "mean")
).reset_index()

agg_hidran = df_hidran_rekap.groupby(["kecamatan", "kelurahan"])["jumlah"].sum().reset_index().rename(columns={"jumlah": "jumlah_hidran"})
agg_pos = df_pos.groupby(["kecamatan", "kelurahan"])["count_jumlah"].sum().reset_index().rename(columns={"count_jumlah": "jumlah_pos_damkar"})

df_all = df_demo.merge(agg_2025, on=["wilayah", "kecamatan", "kelurahan"], how="left")
df_all = df_all.merge(agg_hidran, on=["kecamatan", "kelurahan"], how="left")
df_all = df_all.merge(agg_pos, on=["kecamatan", "kelurahan"], how="left")

koordinat_kelurahan_manual = {
    "MAPHAR": (-6.148500, 106.819800),
    "KEAGUNGAN": (-6.146038, 106.814200),
    "KALI ANYAR": (-6.150800, 106.801500),
}
for kel_nama, (lat_m, lon_m) in koordinat_kelurahan_manual.items():
    m_kel = df_all["kelurahan"] == kel_nama
    df_all.loc[m_kel, "lat_centroid"] = df_all.loc[m_kel, "lat_centroid"].fillna(lat_m)
    df_all.loc[m_kel, "lon_centroid"] = df_all.loc[m_kel, "lon_centroid"].fillna(lon_m)

df_all["lat_centroid"] = df_all.groupby("kecamatan")["lat_centroid"].transform(lambda x: x.fillna(x.mean())).fillna(-6.1683)
df_all["lon_centroid"] = df_all.groupby("kecamatan")["lon_centroid"].transform(lambda x: x.fillna(x.mean())).fillna(106.7588)
df_all = df_all.fillna(0)

# Rekayasa fitur eksogen murni (demografi + luas + infrastruktur proteksi, TANPA variabel jumlah kebakaran!)
df_all["luas_wilayah_km2"] = np.where(
    df_all["jumlah_kepadatan"] > 0,
    df_all["jumlah_penduduk_wni_wna"] / df_all["jumlah_kepadatan"],
    0.0
)
df_all["rasio_hidran_per_10k_jiwa"] = np.where(
    df_all["jumlah_penduduk_wni_wna"] > 0,
    df_all["jumlah_hidran"] / (df_all["jumlah_penduduk_wni_wna"] / 10000.0),
    0.0
)
df_all["indeks_beban_penduduk_hidran"] = df_all["jumlah_penduduk_wni_wna"] / (df_all["jumlah_hidran"] + 1.0)
df_all["kapasitas_mitigasi_infrastruktur"] = df_all["jumlah_hidran"] + (df_all["jumlah_pos_damkar"] * 3.0)

# Fitur eksogen murni (ZERO TARGET LEAKAGE: tidak menyertakan frek_kebakaran atau turunan kejadian)
feature_cols = [
    "jumlah_penduduk_wni_wna",
    "jumlah_kepadatan",
    "luas_wilayah_km2",
    "jumlah_hidran",
    "jumlah_pos_damkar",
    "indeks_beban_penduduk_hidran"
]

# Label target empiris murni dari frekuensi kejadian aktual 2025-2026 (bukan rumus melingkar dari fitur X)
# Rendah: 0-1 kasus | Sedang: 2-3 kasus | Tinggi: >= 4 kasus (seimbang di 267 kelurahan DKI: 89/90/88)
df_all["kelas_risiko"] = pd.cut(
    df_all["frek_kebakaran_2025_2026"],
    bins=[-1, 1, 3, 999],
    labels=["Rendah", "Sedang", "Tinggi"]
)
label_map = {"Rendah": 0, "Sedang": 1, "Tinggi": 2}
inv_label_map = {0: "Rendah", 1: "Sedang", 2: "Tinggi"}
y_all = df_all["kelas_risiko"].map(label_map).astype(int).values
X_all = df_all[feature_cols].values

# Pipeline: StandardScaler berjalan DI DALAM setiap fold CV (mencegah data leakage saat evaluasi)
skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
rf_pipeline = Pipeline([
    ("scaler", StandardScaler()),
    ("rf", RandomForestClassifier(
        n_estimators=200,
        max_depth=5,
        min_samples_leaf=4,
        random_state=42
    ))
])

y_pred_all = cross_val_predict(rf_pipeline, X_all, y_all, cv=skf)
y_prob_all = cross_val_predict(rf_pipeline, X_all, y_all, cv=skf, method="predict_proba")

# Evaluasi biner tambahan (Tinggi >= 4 kasus vs Non-Tinggi) untuk transparansi metrik
y_bin_all = (df_all["frek_kebakaran_2025_2026"] >= 4).astype(int).values
y_pred_bin = cross_val_predict(rf_pipeline, X_all, y_bin_all, cv=skf)
y_prob_bin = cross_val_predict(rf_pipeline, X_all, y_bin_all, cv=skf, method="predict_proba")[:, 1]

# Latih pipeline final pada seluruh data DKI (267 kelurahan) untuk penyimpanan model & feature importance
rf_pipeline.fit(X_all, y_all)
rf_clf = rf_pipeline.named_steps["rf"]
scaler_final = rf_pipeline.named_steps["scaler"]

z_vals = scaler_final.transform(X_all)
for i, col in enumerate(feature_cols):
    df_all[f"z_{col}"] = np.round(z_vals[:, i], 4)

with open(os.path.join(out_dir, "model_rf_pencegahan_jakbar.pkl"), "wb") as mf:
    pickle.dump({
        "pipeline": rf_pipeline,
        "model": rf_clf,
        "scaler": scaler_final,
        "features": feature_cols,
        "target_definition": "Empiris kejadian 2025-2026: Rendah (0-1), Sedang (2-3), Tinggi (>=4)"
    }, mf)

df_all["prediksi_kelas_rf"] = pd.Series(y_pred_all).map(inv_label_map)
df_all["probabilitas_risiko_tinggi"] = np.round(y_prob_all[:, 2], 4)
# Skor risiko komposit berbasis probabilitas model RF (0.0 s.d. 1.0, bebas leakage & kompatibel dengan PostGIS)
df_all["skor_risiko_komposit"] = np.round(0.5 * y_prob_all[:, 1] + 1.0 * y_prob_all[:, 2], 4)

jb_mask = (df_all["wilayah"] == "JAKARTA BARAT").values
df_jb = df_all[jb_mask].copy().reset_index(drop=True)

metrics_rf_3class_jb = {
    "precision_weighted": round(float(precision_score(y_all[jb_mask], y_pred_all[jb_mask], average="weighted")), 4),
    "recall_weighted": round(float(recall_score(y_all[jb_mask], y_pred_all[jb_mask], average="weighted")), 4),
    "f1_weighted": round(float(f1_score(y_all[jb_mask], y_pred_all[jb_mask], average="weighted")), 4),
    "roc_auc_ovr_weighted": round(float(roc_auc_score(y_all[jb_mask], y_prob_all[jb_mask], multi_class="ovr", average="weighted")), 4),
    "weighted_kappa": round(float(cohen_kappa_score(y_all[jb_mask], y_pred_all[jb_mask], weights="quadratic")), 4)
}
metrics_rf_binary_jb = {
    "precision_weighted": round(float(precision_score(y_bin_all[jb_mask], y_pred_bin[jb_mask], average="weighted")), 4),
    "recall_weighted": round(float(recall_score(y_bin_all[jb_mask], y_pred_bin[jb_mask], average="weighted")), 4),
    "f1_weighted": round(float(f1_score(y_bin_all[jb_mask], y_pred_bin[jb_mask], average="weighted")), 4),
    "roc_auc": round(float(roc_auc_score(y_bin_all[jb_mask], y_prob_bin[jb_mask])), 4),
    "kappa": round(float(cohen_kappa_score(y_bin_all[jb_mask], y_pred_bin[jb_mask])), 4)
}

print(f"[2. Random Forest Bebas Leakage - 3 Kelas (56 Kel. Jakbar)] "
      f"P={metrics_rf_3class_jb['precision_weighted']:.4f} | "
      f"R={metrics_rf_3class_jb['recall_weighted']:.4f} | "
      f"F1={metrics_rf_3class_jb['f1_weighted']:.4f} | "
      f"ROC-AUC={metrics_rf_3class_jb['roc_auc_ovr_weighted']:.4f} | "
      f"Weighted Kappa={metrics_rf_3class_jb['weighted_kappa']:.4f}")
print(f"[   Random Forest Bebas Leakage - Biner Risiko Tinggi >=4 ] "
      f"P={metrics_rf_binary_jb['precision_weighted']:.4f} | "
      f"R={metrics_rf_binary_jb['recall_weighted']:.4f} | "
      f"F1={metrics_rf_binary_jb['f1_weighted']:.4f} | "
      f"ROC-AUC={metrics_rf_binary_jb['roc_auc']:.4f} | "
      f"Kappa={metrics_rf_binary_jb['kappa']:.4f}")


# ==============================================================================
# 3. ANALISIS CAKUPAN RADIUS HIDRAN (100m & 200m) & SPATIAL COVERAGE GAP
# ==============================================================================
hidran_presisi_path = os.path.join(postgis_dir, "titik_hidran_jakbar_presisi.csv")
df_hidran_pts = pd.read_csv(hidran_presisi_path).fillna("")

# Revisi Bimbingan Ke-4: yang dihitung sebagai sumber air hanya "hidran layak damkar", yaitu hidran
# yang TIDAK rusak dan BUKAN milik kompleks/perumahan/privat (kategori_akses "Kompleks/Privat").
# Hidran kompleks/privat tetap ditampilkan di peta sebagai informasi, tetapi tidak dihitung karena
# pengelola kawasan wajib menyediakan proteksi kebakaran sendiri (Permen PU No. 26/PRT/M/2008).
# Hidran berstatus akses "Perlu Cek" tetap dihitung sementara sampai diverifikasi.
mask_rusak = df_hidran_pts["kondisi"].astype(str).str.lower().str.contains("rusak")
mask_privat = df_hidran_pts["kategori_akses"].astype(str).str.lower().str.contains("privat|kompleks")
mask_perlu_cek = df_hidran_pts["kategori_akses"].astype(str).str.lower().str.contains("cek")
df_hidran_aktif = df_hidran_pts[~mask_rusak & ~mask_privat].copy().reset_index(drop=True)
df_hidran_rusak = df_hidran_pts[mask_rusak].copy().reset_index(drop=True)
df_hidran_privat = df_hidran_pts[~mask_rusak & mask_privat].copy().reset_index(drop=True)
df_hidran_umum_saja = df_hidran_pts[~mask_rusak & ~mask_privat & ~mask_perlu_cek].copy().reset_index(drop=True)
df_hidran_semua_non_rusak = df_hidran_pts[~mask_rusak].copy().reset_index(drop=True)


def _ringkas_cakupan(df_h):
    """Ringkasan cakupan 225 titik api terhadap sekumpulan hidran (untuk analisis sensitivitas)."""
    d_min = haversine_matrix_meter(
        df_st["latitude"].values, df_st["longitude"].values,
        df_h["latitude"].values, df_h["longitude"].values
    ).min(axis=1)
    n = len(d_min)
    return {
        "jumlah_hidran_dihitung": int(len(df_h)),
        "aman_100m": int((d_min <= 100.0).sum()),
        "darurat_100_200m": int(((d_min > 100.0) & (d_min <= 200.0)).sum()),
        "blind_spot_gt200m": int((d_min > 200.0).sum()),
        "persen_blind_spot_gt200m": round(float((d_min > 200.0).sum()) / n * 100.0, 2),
        "median_jarak_hidran_m": round(float(np.median(d_min)), 1),
    }


sensitivitas_cakupan = {
    "skenario_utama_umum_dan_perlu_cek": _ringkas_cakupan(df_hidran_aktif),
    "umum_terverifikasi_saja": _ringkas_cakupan(df_hidran_umum_saja),
    "semua_non_rusak_termasuk_privat_v3_2": _ringkas_cakupan(df_hidran_semua_non_rusak),
}

# Hitung jarak Haversine seluruh 225 titik kebakaran terhadap hidran layak damkar (non-rusak, non-privat)
d_fire_hydrant = haversine_matrix_meter(
    df_st["latitude"].values, df_st["longitude"].values,
    df_hidran_aktif["latitude"].values, df_hidran_aktif["longitude"].values
)
min_dist_fire_m = d_fire_hydrant.min(axis=1)
nearest_h_idx = d_fire_hydrant.argmin(axis=1)

df_st["jarak_hidran_terdekat_m"] = np.round(min_dist_fire_m, 1)
df_st["id_hidran_terdekat"] = df_hidran_aktif.iloc[nearest_h_idx]["id_hidran"].values
df_st["status_jangkauan_hidran"] = np.where(
    min_dist_fire_m <= 100.0,
    "Zona Aman (<=100m)",
    np.where(min_dist_fire_m <= 200.0, "Batas Darurat (100-200m)", "Di Luar Jangkauan (>200m)")
)

# Simpan hasil ST-DBSCAN yang sudah diperkaya jarak & status jangkauan hidran
df_st.to_csv(os.path.join(out_dir, "st_dbscan_results.csv"), index=False, encoding="utf-8")

geojson_features = []
for idx, row in df_st.iterrows():
    geojson_features.append({
        "type": "Feature",
        "geometry": {
            "type": "Point",
            "coordinates": [float(row["longitude"]), float(row["latitude"])]
        },
        "properties": {
            "id_kejadian": f"HOTSPOT-JB-{idx+1:03d}",
            "periode_data": int(row["periode_data"]),
            "bulan": int(row["bulan"]),
            "kecamatan": str(row["kecamatan"]),
            "kelurahan": str(row["kelurahan"]),
            "alamat": str(row["alamat"]),
            "penyebab_bencana": str(row["penyebab_bencana"]),
            "cluster_id": int(row["cluster_st_dbscan"]),
            "status_klaster": "Noise" if int(row["cluster_st_dbscan"]) == -1 else f"Klaster Hotspot {int(row['cluster_st_dbscan']) + 1}",
            "jarak_hidran_terdekat_m": float(row["jarak_hidran_terdekat_m"]),
            "id_hidran_terdekat": str(row["id_hidran_terdekat"]),
            "status_jangkauan_hidran": str(row["status_jangkauan_hidran"])
        }
    })

with open(os.path.join(out_dir, "hotspot_clusters_jakbar.geojson"), "w", encoding="utf-8") as gf:
    json.dump({"type": "FeatureCollection", "features": geojson_features}, gf, indent=2, ensure_ascii=False)

n_total_fire = len(df_st)
n_aman_100 = int((min_dist_fire_m <= 100.0).sum())
n_darurat_200 = int(((min_dist_fire_m > 100.0) & (min_dist_fire_m <= 200.0)).sum())
n_luar_200 = int((min_dist_fire_m > 200.0).sum())

print(f"[3. Cakupan Hidran Eksisting ({len(df_hidran_aktif)} Layak Damkar | {len(df_hidran_privat)} Kompleks/Privat dikecualikan | {len(df_hidran_rusak)} Rusak)]")
print(f"    Aman <=100m: {n_aman_100} ({n_aman_100/n_total_fire*100:.2f}%) | "
      f"Darurat 100-200m: {n_darurat_200} ({n_darurat_200/n_total_fire*100:.2f}%) | "
      f"Di Luar >200m (Blind Spot): {n_luar_200} ({n_luar_200/n_total_fire*100:.2f}%) | "
      f"Median jarak: {np.median(min_dist_fire_m):.1f} m")
for _nama, _r in sensitivitas_cakupan.items():
    print(f"    Sensitivitas {_nama}: {_r['jumlah_hidran_dihitung']} hidran | blind spot {_r['blind_spot_gt200m']} "
          f"({_r['persen_blind_spot_gt200m']:.2f}%) | median {_r['median_jarak_hidran_m']:.1f} m")

# Ringkasan celah cakupan per kelurahan untuk digabung ke tabel RF 56 kelurahan
agg_gap_kel = df_st.groupby(["kecamatan", "kelurahan"]).agg(
    titik_api_terjangkau_200m=("jarak_hidran_terdekat_m", lambda s: int((s <= 200.0).sum())),
    titik_api_blind_spot_200m=("jarak_hidran_terdekat_m", lambda s: int((s > 200.0).sum())),
    rata_jarak_hidran_m=("jarak_hidran_terdekat_m", "mean")
).reset_index()

agg_h_pts = df_hidran_pts.groupby(["kecamatan", "kelurahan"]).agg(
    jumlah_hidran_presisi_total=("id_hidran", "count"),
    jumlah_hidran_presisi_rusak=("kondisi", lambda s: int(s.astype(str).str.lower().str.contains("rusak").sum()))
).reset_index()

df_jb = df_jb.merge(agg_gap_kel, on=["kecamatan", "kelurahan"], how="left")
df_jb = df_jb.merge(agg_h_pts, on=["kecamatan", "kelurahan"], how="left")
df_jb["titik_api_terjangkau_200m"] = df_jb["titik_api_terjangkau_200m"].fillna(0).astype(int)
df_jb["titik_api_blind_spot_200m"] = df_jb["titik_api_blind_spot_200m"].fillna(0).astype(int)
df_jb["rata_jarak_hidran_m"] = np.round(df_jb["rata_jarak_hidran_m"].fillna(0.0), 1)
df_jb["jumlah_hidran_presisi_total"] = df_jb["jumlah_hidran_presisi_total"].fillna(0).astype(int)
df_jb["jumlah_hidran_presisi_rusak"] = df_jb["jumlah_hidran_presisi_rusak"].fillna(0).astype(int)


# ==============================================================================
# 4. ALGORITMA REKOMENDASI TITIK HIDRAN BARU (GREEDY MCLP v3.2.0)
#    Pembaruan v3.1.0:
#      (a) Bobot urgensi tambahan untuk kedekatan Objek Vital (<= 250 m)
#      (b) Road-Snapping koordinat usulan ke tepi jaringan jalan raya utama OSM
#      (c) Atribut jarak permukiman padat ke jalan raya utama (meter)
#    Pembaruan v3.2.0 (Revisi Sesi 3 - usulan hanya di tepi JALAN RAYA):
#      (d) Road-Snapping HANYA ke kelas jalan raya (trunk/primary/secondary/tertiary + _link);
#          jalan lingkungan (residential/unclassified) & gang tidak lagi dipakai
#      (e) Penandaan hidran eksisting yang berada di gang / jalan lingkungan (> 30 m dari jalan raya)
#      (f) Jarak pusat permukiman ke tepi jalan raya menjadi FAKTOR SKOR:
#          kandidat > 150 m dilewati (batas gelaran selang), dan skor dikalikan faktor akses
#          1,0 (0 m) turun linear sampai 0,5 (150 m)
#      (g) Bobot KEPADATAN PENDUDUK (Revisi Sesi 2): titik api di kelurahan Sangat Padat
#          (>= kuartil 3 kepadatan 56 kelurahan Jakbar) +0,40; Padat (>= median) +0,20
# ==============================================================================
objek_vital_path = os.path.join(postgis_dir, "objek_vital_jakbar.csv")
jalan_titik_path = os.path.join(postgis_dir, "jalan_utama_jakbar_titik.csv")

df_objek_vital = pd.read_csv(objek_vital_path).fillna("") if os.path.exists(objek_vital_path) else pd.DataFrame()
df_jalan_titik = pd.read_csv(jalan_titik_path).fillna("") if os.path.exists(jalan_titik_path) else pd.DataFrame()

# (d) Hanya kelas jalan raya yang dapat dilalui & bermanuver truk damkar (bukan jalan lingkungan / gang)
KELAS_JALAN_RAYA = {
    "trunk", "trunk_link",
    "primary", "primary_link",
    "secondary", "secondary_link",
    "tertiary", "tertiary_link",
}
n_simpul_jalan_semua = len(df_jalan_titik)
if n_simpul_jalan_semua > 0:
    df_jalan_titik = df_jalan_titik[
        df_jalan_titik["kelas_jalan"].astype(str).str.strip().str.lower().isin(KELAS_JALAN_RAYA)
    ].copy().reset_index(drop=True)
print(f"[4a. Filter Jalan Raya] {len(df_jalan_titik)} dari {n_simpul_jalan_semua} simpul jalan dipakai "
      f"(kelas: trunk/primary/secondary/tertiary; residential/unclassified/gang dikecualikan)")

has_objek_vital = len(df_objek_vital) > 0
has_jalan_utama = len(df_jalan_titik) > 0

road_tree = None
road_lats = None
road_lons = None
if has_jalan_utama:
    road_lats = df_jalan_titik["latitude"].astype(float).values
    road_lons = df_jalan_titik["longitude"].astype(float).values
    road_xy = latlon_ke_meter_lokal(road_lats, road_lons)
    road_tree = cKDTree(road_xy)


def snap_ke_jalan_utama(lat_asal, lon_asal):
    """Menggeser (snap) koordinat ke titik terdekat pada jaringan jalan raya utama OSM."""
    if not has_jalan_utama or road_tree is None:
        return lat_asal, lon_asal, 0.0, "Belum Tersedia", "tidak_tercatat"
    q_xy = latlon_ke_meter_lokal([lat_asal], [lon_asal])[0]
    # Ambil 5 kandidat terdekat dari cKDTree lalu pilih jarak Haversine eksak terkecil
    _, cand_idxs = road_tree.query(q_xy, k=min(5, len(road_lats)))
    cand_idxs = np.atleast_1d(cand_idxs)
    dists = haversine_matrix_meter([lat_asal], [lon_asal], road_lats[cand_idxs], road_lons[cand_idxs])[0]
    best_local = int(np.argmin(dists))
    best_idx = int(cand_idxs[best_local])
    return (
        float(road_lats[best_idx]),
        float(road_lons[best_idx]),
        float(dists[best_local]),
        str(df_jalan_titik.iloc[best_idx]["nama_jalan"]),
        str(df_jalan_titik.iloc[best_idx]["kelas_jalan"]),
    )


# (e) Penandaan hidran eksisting di gang / jalan lingkungan (jarak > 30 m dari simpul jalan raya terdekat)
AMBANG_HIDRAN_TEPI_JALAN_M = 30.0
if has_jalan_utama and len(df_hidran_pts) > 0:
    h_xy = latlon_ke_meter_lokal(df_hidran_pts["latitude"].astype(float).values,
                                 df_hidran_pts["longitude"].astype(float).values)
    _, h_idx = road_tree.query(h_xy, k=1)
    h_idx = np.atleast_1d(h_idx)
    jarak_h_jalan = np.array([
        haversine_matrix_meter([la], [lo], [road_lats[j]], [road_lons[j]])[0, 0]
        for la, lo, j in zip(df_hidran_pts["latitude"].astype(float).values,
                             df_hidran_pts["longitude"].astype(float).values, h_idx)
    ])
    df_hidran_pts["jarak_ke_jalan_raya_m"] = np.round(jarak_h_jalan, 1)
    df_hidran_pts["jalan_raya_terdekat"] = df_jalan_titik.iloc[h_idx]["nama_jalan"].astype(str).values
    df_hidran_pts["akses_jalan_damkar"] = np.where(
        jarak_h_jalan <= AMBANG_HIDRAN_TEPI_JALAN_M,
        "Tepi Jalan Raya",
        "Dalam Gang / Jalan Lingkungan"
    )
    # Simpan kembali ke dataset presisi agar API /hidran-presisi & peta menampilkan status akses
    df_hidran_pts.to_csv(hidran_presisi_path, index=False, encoding="utf-8")
    n_hidran_gang = int((df_hidran_pts["akses_jalan_damkar"] != "Tepi Jalan Raya").sum())
else:
    n_hidran_gang = 0
print(f"[4b. Akses Hidran Eksisting] {n_hidran_gang} dari {len(df_hidran_pts)} hidran berada > "
      f"{AMBANG_HIDRAN_TEPI_JALAN_M:.0f} m dari jalan raya (Dalam Gang / Jalan Lingkungan)")

kel_risk_lookup = df_jb.set_index(["kecamatan", "kelurahan"])[
    ["prediksi_kelas_rf", "probabilitas_risiko_tinggi", "jumlah_hidran", "jumlah_kepadatan"]
].to_dict(orient="index")

df_uncov = df_st[df_st["jarak_hidran_terdekat_m"] > 200.0].copy().reset_index(drop=True)

# Pre-komputasi jarak setiap titik api blind spot ke Objek Vital (Gedung Pemerintahan & Cagar Budaya)
RADIUS_BOBOT_OBJEK_VITAL_M = 250.0
if has_objek_vital:
    ov_lats = df_objek_vital["latitude"].astype(float).values
    ov_lons = df_objek_vital["longitude"].astype(float).values
    d_uncov_ov = haversine_matrix_meter(
        df_uncov["latitude"].values, df_uncov["longitude"].values,
        ov_lats, ov_lons
    )
    uncov_min_ov_m = d_uncov_ov.min(axis=1)
    uncov_nearest_ov_idx = d_uncov_ov.argmin(axis=1)
    uncov_nearest_ov_kat = df_objek_vital.iloc[uncov_nearest_ov_idx]["kategori_objek"].values
else:
    uncov_min_ov_m = np.full(len(df_uncov), 99999.0)
    uncov_nearest_ov_kat = np.array([""] * len(df_uncov))

# (g) Ambang kepadatan penduduk (jiwa/km2) dari 56 kelurahan Jakarta Barat
AMBANG_KEPADATAN_PADAT = float(df_jb["jumlah_kepadatan"].quantile(0.50))
AMBANG_KEPADATAN_SANGAT_PADAT = float(df_jb["jumlah_kepadatan"].quantile(0.75))
BOBOT_KEPADATAN = {"Sangat Padat": 0.40, "Padat": 0.20, "Sedang/Rendah": 0.0}


def kategori_kepadatan(kepadatan):
    kepadatan = float(kepadatan or 0)
    if kepadatan >= AMBANG_KEPADATAN_SANGAT_PADAT:
        return "Sangat Padat"
    if kepadatan >= AMBANG_KEPADATAN_PADAT:
        return "Padat"
    return "Sedang/Rendah"


print(f"[4c. Bobot Kepadatan Penduduk] Padat >= {AMBANG_KEPADATAN_PADAT:,.0f} jiwa/km2 (+0,20) | "
      f"Sangat Padat >= {AMBANG_KEPADATAN_SANGAT_PADAT:,.0f} jiwa/km2 (+0,40)")

# Hitung bobot urgensi per titik api blind spot
weights = []
n_blindspot_padat = 0
n_blindspot_dekat_ov = 0
for i_u, r in df_uncov.iterrows():
    kinfo = kel_risk_lookup.get((r["kecamatan"], r["kelurahan"]), {})
    w = 1.0
    if int(r["cluster_st_dbscan"]) != -1:
        w += 0.50  # Berada di dalam klaster hotspot ST-DBSCAN
    if "LISTRIK" in str(r["penyebab_bencana"]).upper():
        w += 0.25  # Dipicu korsleting listrik
    if kinfo.get("prediksi_kelas_rf") == "Tinggi":
        w += 0.45
    elif kinfo.get("prediksi_kelas_rf") == "Sedang":
        w += 0.20
    if float(kinfo.get("jumlah_hidran", 0)) == 0:
        w += 0.35  # Kelurahan belum punya hidran resmi 2024 sama sekali
    if float(r["jarak_hidran_terdekat_m"]) >= 1000.0:
        w += 0.30  # Sangat jauh dari hidran eksisting (>= 1 km)
    # Revisi Sesi 2: bobot kepadatan penduduk (rumah berdempetan -> risiko rambatan api tinggi)
    kat_padat = kategori_kepadatan(kinfo.get("jumlah_kepadatan", 0))
    w += BOBOT_KEPADATAN[kat_padat]
    if kat_padat != "Sedang/Rendah":
        n_blindspot_padat += 1
    # Revisi 2: Tambahan bobot kedekatan Objek Vital (<= 250 m)
    if uncov_min_ov_m[i_u] <= RADIUS_BOBOT_OBJEK_VITAL_M:
        n_blindspot_dekat_ov += 1
        if "Cagar Budaya" in str(uncov_nearest_ov_kat[i_u]):
            w += 0.40  # Prioritas tinggi perlindungan bangunan cagar budaya / bersejarah
        else:
            w += 0.30  # Prioritas perlindungan gedung pemerintahan
    weights.append(w)

df_uncov["bobot_urgensi"] = np.array(weights, dtype=float)

# Greedy MCLP (radius layanan 200m sesuai SNI 03-1735-2000; jarak minimum antar usulan 300m)
RADIUS_LAYANAN_M = 200.0
MIN_JARAK_ANTAR_USULAN_M = 300.0
MAX_REKOMENDASI = 20
# (f) Faktor akses jalan: batas jarak permukiman ke tepi jalan raya & penalti skor linear
MAKS_JARAK_PERMUKIMAN_KE_JALAN_M = 150.0
FAKTOR_AKSES_MINIMUM = 0.5


def faktor_akses_jalan(jarak_m):
    """1,0 bila tepat di tepi jalan raya, turun linear sampai 0,5 pada batas 150 m."""
    rasio = min(max(float(jarak_m), 0.0), MAKS_JARAK_PERMUKIMAN_KE_JALAN_M) / MAKS_JARAK_PERMUKIMAN_KE_JALAN_M
    return 1.0 - (1.0 - FAKTOR_AKSES_MINIMUM) * rasio


n_kandidat_terlalu_jauh = 0

uncov_lats = df_uncov["latitude"].values
uncov_lons = df_uncov["longitude"].values
d_uncov_pair = haversine_matrix_meter(uncov_lats, uncov_lons, uncov_lats, uncov_lons)
remaining_mask = np.ones(len(df_uncov), dtype=bool)

rekom_rows = []
selected_coords = []

for rank in range(1, MAX_REKOMENDASI + 1):
    rem_indices = np.where(remaining_mask)[0]
    if len(rem_indices) == 0:
        break

    best_score = -1.0
    best_group = None
    best_cand_info = None

    for idx_i in rem_indices:
        in_rad = rem_indices[d_uncov_pair[idx_i, rem_indices] <= RADIUS_LAYANAN_M]
        if len(in_rad) == 0:
            continue

        w_grp = df_uncov["bobot_urgensi"].values[in_rad]
        c_lat = float(np.sum(uncov_lats[in_rad] * w_grp) / np.sum(w_grp))
        c_lon = float(np.sum(uncov_lons[in_rad] * w_grp) / np.sum(w_grp))

        # Road-snapping ke tepi jalan raya utama yang dapat dilalui truk damkar
        snap_lat, snap_lon, dist_ke_jalan_m, nama_jalan, kelas_jalan = snap_ke_jalan_utama(c_lat, c_lon)
        # (f) Lewati kandidat yang pusat permukimannya terlalu jauh dari jalan raya
        if has_jalan_utama and dist_ke_jalan_m > MAKS_JARAK_PERMUKIMAN_KE_JALAN_M:
            n_kandidat_terlalu_jauh += 1
            continue

        d_ex = haversine_matrix_meter(
            [snap_lat], [snap_lon],
            df_hidran_aktif["latitude"].values, df_hidran_aktif["longitude"].values
        ).min()
        if d_ex < 200.0:
            continue
        if selected_coords:
            sel_arr = np.array(selected_coords)
            d_prev = haversine_matrix_meter([snap_lat], [snap_lon], sel_arr[:, 0], sel_arr[:, 1]).min()
            if d_prev < MIN_JARAK_ANTAR_USULAN_M:
                continue

        d_to_snap = haversine_matrix_meter([snap_lat], [snap_lon], uncov_lats[rem_indices], uncov_lons[rem_indices])[0]
        cov_grp = rem_indices[d_to_snap <= RADIUS_LAYANAN_M]
        if len(cov_grp) == 0:
            continue

        # (f) Skor = total bobot urgensi titik api tercakup x faktor akses jalan raya
        f_akses = faktor_akses_jalan(dist_ke_jalan_m) if has_jalan_utama else 1.0
        score = float(np.sum(df_uncov["bobot_urgensi"].values[cov_grp])) * f_akses
        if score > best_score:
            best_score = score
            best_group = cov_grp
            best_cand_info = (c_lat, c_lon, snap_lat, snap_lon, dist_ke_jalan_m, nama_jalan, kelas_jalan)

    if best_group is None:
        break

    c_lat, c_lon, snap_lat, snap_lon, dist_ke_jalan_m, nama_jalan, kelas_jalan = best_cand_info
    selected_coords.append([snap_lat, snap_lon])
    remaining_mask[best_group] = False

    d_grp_to_snap = haversine_matrix_meter([snap_lat], [snap_lon], uncov_lats[best_group], uncov_lons[best_group])[0]
    n_cov_200 = int(len(best_group))
    n_cov_100 = int((d_grp_to_snap <= 100.0).sum())
    rep_idx = best_group[int(np.argmin(d_grp_to_snap))]
    rep_row = df_uncov.iloc[rep_idx]

    d_ex_min = float(haversine_matrix_meter(
        [snap_lat], [snap_lon],
        df_hidran_aktif["latitude"].values, df_hidran_aktif["longitude"].values
    ).min())

    # Analisis kedekatan titik usulan terhadap Objek Vital
    if has_objek_vital:
        d_snap_ov = haversine_matrix_meter([snap_lat], [snap_lon], ov_lats, ov_lons)[0]
        idx_ov_near = int(np.argmin(d_snap_ov))
        jarak_ov_m = round(float(d_snap_ov[idx_ov_near]), 1)
        nama_ov_near = str(df_objek_vital.iloc[idx_ov_near]["nama_objek"])
        kat_ov_near = str(df_objek_vital.iloc[idx_ov_near]["kategori_objek"])
        jml_ov_300m = int((d_snap_ov <= 300.0).sum())
    else:
        jarak_ov_m = 0.0
        nama_ov_near = "-"
        kat_ov_near = "-"
        jml_ov_300m = 0

    kec_r = str(rep_row["kecamatan"])
    kel_r = str(rep_row["kelurahan"])
    kinfo = kel_risk_lookup.get((kec_r, kel_r), {})
    cluster_vals = [int(c) for c in df_uncov.iloc[best_group]["cluster_st_dbscan"].values if int(c) != -1]
    klaster_label = f"Klaster Hotspot {cluster_vals[0] + 1}" if cluster_vals else "Non-Klaster (Blind Spot Rawan)"

    alasan_parts = [
        f"Mencakup {n_cov_200} titik kebakaran 2025-2026 di luar radius 200 m",
        f"di-snap ke tepi {nama_jalan} ({kelas_jalan}, {dist_ke_jalan_m:.1f} m dari pusat titik api permukiman)",
        f"jarak hidran aktif terdekat {d_ex_min:.0f} m"
    ]
    if jml_ov_300m > 0:
        alasan_parts.append(f"melindungi {jml_ov_300m} objek vital dalam radius 300 m (terdekat: {nama_ov_near}, {jarak_ov_m:.0f} m)")
    if cluster_vals:
        alasan_parts.append(f"berada pada {klaster_label}")
    if float(kinfo.get("jumlah_hidran", 0)) == 0:
        alasan_parts.append("kelurahan belum memiliki hidran pada rekap 2024")
    kepadatan_kel = float(kinfo.get("jumlah_kepadatan", 0))
    kat_padat_kel = kategori_kepadatan(kepadatan_kel)
    if kat_padat_kel != "Sedang/Rendah":
        alasan_parts.append(f"permukiman {kat_padat_kel.lower()} ({kepadatan_kel:,.0f} jiwa/km2)")

    rekom_rows.append({
        "id_rekomendasi": f"REK-HDR-{rank:03d}",
        "peringkat_prioritas": rank,
        "kecamatan": kec_r,
        "kelurahan": kel_r,
        "latitude": round(snap_lat, 6),
        "longitude": round(snap_lon, 6),
        "latitude_pusat_permukiman": round(c_lat, 6),
        "longitude_pusat_permukiman": round(c_lon, 6),
        "nama_jalan_utama": nama_jalan,
        "kelas_jalan_utama": kelas_jalan,
        "jarak_permukiman_ke_jalan_m": round(dist_ke_jalan_m, 1),
        "alamat_referensi": str(rep_row["alamat"]),
        "titik_api_tercakup_200m": n_cov_200,
        "titik_api_tercakup_100m": n_cov_100,
        "jarak_hidran_eksisting_m": round(d_ex_min, 1),
        "objek_vital_terdekat": nama_ov_near,
        "kategori_objek_vital_terdekat": kat_ov_near,
        "jarak_objek_vital_m": jarak_ov_m,
        "jumlah_objek_vital_300m": jml_ov_300m,
        "klaster_st_dbscan": klaster_label,
        "kepadatan_penduduk_jiwa_km2": round(kepadatan_kel, 1),
        "kategori_kepadatan": kat_padat_kel,
        "kelas_risiko_kelurahan": str(kinfo.get("prediksi_kelas_rf", "Sedang")),
        "jumlah_hidran_rekap_2024": int(kinfo.get("jumlah_hidran", 0)),
        "faktor_akses_jalan": round(faktor_akses_jalan(dist_ke_jalan_m) if has_jalan_utama else 1.0, 3),
        "skor_urgensi_mentah": round(best_score, 3),
        "alasan_rekomendasi": "; ".join(alasan_parts)
    })

df_rekom = pd.DataFrame(rekom_rows)
if len(df_rekom) > 0:
    max_s = df_rekom["skor_urgensi_mentah"].max()
    df_rekom["skor_urgensi_100"] = np.round((df_rekom["skor_urgensi_mentah"] / max_s) * 100.0, 1)
else:
    df_rekom["skor_urgensi_100"] = []

df_rekom.to_csv(os.path.join(out_dir, "rekomendasi_titik_hidran_baru.csv"), index=False, encoding="utf-8")

# Ekspor GeoJSON Rekomendasi Titik Hidran Baru untuk PostGIS & Peta Leaflet
rekom_features = []
for _, r in df_rekom.iterrows():
    rekom_features.append({
        "type": "Feature",
        "geometry": {
            "type": "Point",
            "coordinates": [float(r["longitude"]), float(r["latitude"])]
        },
        "properties": {k: (v.item() if hasattr(v, "item") else v) for k, v in r.to_dict().items()}
    })

with open(os.path.join(out_dir, "rekomendasi_titik_hidran_baru.geojson"), "w", encoding="utf-8") as rf_geo:
    json.dump({"type": "FeatureCollection", "features": rekom_features}, rf_geo, indent=2, ensure_ascii=False)

total_baru_tercakup = int(df_rekom["titik_api_tercakup_200m"].sum()) if len(df_rekom) > 0 else 0
cakupan_setelah = n_aman_100 + n_darurat_200 + total_baru_tercakup
rata_snap_m = round(float(df_rekom["jarak_permukiman_ke_jalan_m"].mean()), 1) if len(df_rekom) > 0 else 0.0
max_snap_m = round(float(df_rekom["jarak_permukiman_ke_jalan_m"].max()), 1) if len(df_rekom) > 0 else 0.0
usulan_dekat_ov = int((df_rekom["jumlah_objek_vital_300m"] > 0).sum()) if len(df_rekom) > 0 else 0

print(f"[4. Rekomendasi Titik Hidran Baru (Greedy MCLP v3.2.0 + Road-Snapping Jalan Raya + Objek Vital)]")
print(f"    Objek vital dimuat  : {len(df_objek_vital)} lokasi ({n_blindspot_dekat_ov} titik api blind spot <=250m objek vital)")
print(f"    Titik jalan utama   : {len(df_jalan_titik)} simpul jalan akses damkar")
print(f"    Usulan terpilih     : {len(df_rekom)} titik | Menutup {total_baru_tercakup} titik api blind spot")
print(f"    Proyeksi cakupan    : {(n_aman_100+n_darurat_200)/n_total_fire*100:.2f}% -> {cakupan_setelah/n_total_fire*100:.2f}%")
print(f"    Road-Snapping       : rata-rata {rata_snap_m} m (maks {max_snap_m} m) dari pusat titik api permukiman ke tepi jalan")
print(f"    Proteksi Objek Vital: {usulan_dekat_ov}/{len(df_rekom)} usulan mencakup objek vital dalam radius 300 m")
print(f"    Kepadatan Penduduk  : {n_blindspot_padat}/{len(df_uncov)} titik api blind spot di kelurahan Padat/Sangat Padat | "
      f"usulan per kategori: {df_rekom['kategori_kepadatan'].value_counts().to_dict() if len(df_rekom) > 0 else {}}")
print(f"    Faktor Akses Jalan  : kandidat > {MAKS_JARAK_PERMUKIMAN_KE_JALAN_M:.0f} m dari jalan raya dilewati "
      f"({n_kandidat_terlalu_jauh} evaluasi kandidat), skor x faktor 1,0 -> {FAKTOR_AKSES_MINIMUM}")


# ==============================================================================
# 5. REKOMENDASI PENCEGAHAN PER KELURAHAN & EKSPOR API JSON TERINTEGRASI
# ==============================================================================
rekom_per_kel = df_rekom.groupby(["kecamatan", "kelurahan"]).size().to_dict() if len(df_rekom) > 0 else {}


def buat_rekomendasi_pencegahan(row):
    rekom = []
    if row["jumlah_hidran_presisi_rusak"] > 0:
        rekom.append(f"Prioritas Perbaikan {int(row['jumlah_hidran_presisi_rusak'])} Unit Hidran Eksisting Rusak")
    n_usulan = rekom_per_kel.get((row["kecamatan"], row["kelurahan"]), 0)
    if n_usulan > 0:
        rekom.append(f"Prioritas Pemasangan {n_usulan} Titik Hidran Baru (Coverage Gap >200m)")
    elif row["jumlah_hidran"] <= 1 or row["titik_api_blind_spot_200m"] >= 3:
        rekom.append("Prioritas Penambahan & Pemeriksaan Hidran")
    if row["korsleting_listrik"] >= 3 or row["jumlah_kepadatan"] >= 25000:
        rekom.append("Prioritas Inspeksi Instalasi Listrik Rumah Warga")
    if row["prediksi_kelas_rf"] in ["Tinggi", "Sedang"]:
        rekom.append("Penjadwalan Sosialisasi & Edukasi Pencegahan Prioritas (RT/RW, Redkar, PPSU)")
    else:
        rekom.append("Penjadwalan Sosialisasi & Edukasi Pencegahan Rutin (RT/RW, Redkar, PPSU)")
    return "; ".join(rekom)


df_jb["jumlah_usulan_hidran_baru"] = [
    int(rekom_per_kel.get((r["kecamatan"], r["kelurahan"]), 0)) for _, r in df_jb.iterrows()
]
df_jb["rekomendasi_pencegahan"] = df_jb.apply(buat_rekomendasi_pencegahan, axis=1)
df_jb.to_csv(os.path.join(out_dir, "dataset_rf_jakbar_56_kelurahan_zscore_hasil.csv"), index=False, encoding="utf-8")

records_api = []
for idx, row in df_jb.iterrows():
    records_api.append({
        "id": f"PREVENT-JB-{idx+1:03d}",
        "wilayah": {
            "kota_kabupaten": row["wilayah"],
            "kecamatan": row["kecamatan"],
            "kelurahan": row["kelurahan"]
        },
        "koordinat": {
            "latitude": round(float(row["lat_centroid"]), 6),
            "longitude": round(float(row["lon_centroid"]), 6)
        },
        "waktu": "2026-12",
        "skor": {
            "probabilitas_risiko_tinggi": float(row["probabilitas_risiko_tinggi"]),
            "skor_risiko_komposit": float(row["skor_risiko_komposit"]),
            "kategori_kerawanan": str(row["prediksi_kelas_rf"]),
            "kelas_empiris_aktual": str(row["kelas_risiko"]),
            "frekuensi_kebakaran_2025_2026": int(row["frek_kebakaran_2025_2026"]),
            "kasus_korsleting_listrik": int(row["korsleting_listrik"]),
            "jumlah_hidran_2024": int(row["jumlah_hidran"]),
            "jumlah_hidran_presisi_terpetakan": int(row["jumlah_hidran_presisi_total"]),
            "titik_api_di_luar_radius_200m": int(row["titik_api_blind_spot_200m"]),
            "rata_jarak_hidran_m": float(row["rata_jarak_hidran_m"]),
            "usulan_hidran_baru": int(row["jumlah_usulan_hidran_baru"])
        },
        "rekomendasi_pencegahan": row["rekomendasi_pencegahan"].split("; "),
        "status_validasi": "Tervalidasi (5-Fold Stratified CV Pipeline Bebas Target Leakage - v3.2.0)",
        "batasan": "Sistem analisis spasial penentuan titik hidran dan pencegahan pra-kejadian bagi petugas dan perangkat kelurahan."
    })

with open(os.path.join(out_dir, "skema_risiko_kebakaran_standar_api.json"), "w", encoding="utf-8") as f:
    json.dump(records_api, f, indent=2, ensure_ascii=False)

# Simpan ringkasan metrik evaluasi & statistik grafik untuk Backend FastAPI dan Tab Grafik Vue
kec_stats = df_jb.groupby("kecamatan").agg(
    total_kebakaran=("frek_kebakaran_2025_2026", "sum"),
    total_korsleting=("korsleting_listrik", "sum"),
    hidran_rekap_2024=("jumlah_hidran", "sum"),
    hidran_presisi_terpetakan=("jumlah_hidran_presisi_total", "sum"),
    titik_api_blind_spot=("titik_api_blind_spot_200m", "sum"),
    usulan_hidran_baru=("jumlah_usulan_hidran_baru", "sum")
).reset_index()

penyebab_counts = df_st["penyebab_bencana"].fillna("LAINNYA").value_counts().head(6)
ov_kat_counts = df_objek_vital["kategori_objek"].value_counts().to_dict() if has_objek_vital else {}

ringkasan_evaluasi = {
    "versi_program": "3.2.0",
    "st_dbscan": {
        "jumlah_klaster": int(len(set(labels[valid_mask]))),
        "jumlah_titik_valid": int(n_total_fire),
        "jumlah_noise": int(np.sum(~valid_mask)),
        "silhouette_coefficient": round(float(sil_score), 4)
    },
    "random_forest_3kelas_jakbar": metrics_rf_3class_jb,
    "random_forest_biner_tinggi_jakbar": metrics_rf_binary_jb,
    "feature_importance": {
        feat: round(float(imp), 4)
        for feat, imp in zip(feature_cols, rf_clf.feature_importances_)
    },
    "objek_vital_dan_road_snapping": {
        "total_objek_vital": int(len(df_objek_vital)),
        "gedung_pemerintahan": int(ov_kat_counts.get("Gedung Pemerintahan", 0)),
        "cagar_budaya_bersejarah": int(ov_kat_counts.get("Cagar Budaya / Bersejarah", 0)),
        "total_simpul_jalan_utama": int(len(df_jalan_titik)),
        "kelas_jalan_snapping": sorted(KELAS_JALAN_RAYA),
        "usulan_per_kelas_jalan": df_rekom["kelas_jalan_utama"].value_counts().to_dict() if len(df_rekom) > 0 else {},
        "hidran_eksisting_dalam_gang": int(n_hidran_gang),
        "ambang_hidran_tepi_jalan_m": AMBANG_HIDRAN_TEPI_JALAN_M,
        "maks_jarak_permukiman_ke_jalan_diizinkan_m": MAKS_JARAK_PERMUKIMAN_KE_JALAN_M,
        "faktor_akses_minimum": FAKTOR_AKSES_MINIMUM,
        "blind_spot_dekat_objek_vital_250m": int(n_blindspot_dekat_ov),
        "usulan_mencakup_objek_vital_300m": int(usulan_dekat_ov),
        "rata_jarak_permukiman_ke_jalan_m": rata_snap_m,
        "maks_jarak_permukiman_ke_jalan_m": max_snap_m
    },
    "bobot_kepadatan_penduduk": {
        "ambang_padat_jiwa_km2": round(AMBANG_KEPADATAN_PADAT, 1),
        "ambang_sangat_padat_jiwa_km2": round(AMBANG_KEPADATAN_SANGAT_PADAT, 1),
        "bobot": BOBOT_KEPADATAN,
        "blind_spot_di_kelurahan_padat": int(n_blindspot_padat),
        "usulan_per_kategori": df_rekom["kategori_kepadatan"].value_counts().to_dict() if len(df_rekom) > 0 else {},
    },
    "cakupan_hidran": {
        "total_hidran_presisi": int(len(df_hidran_pts)),
        "hidran_non_rusak": int(len(df_hidran_semua_non_rusak)),
        "hidran_layak_damkar": int(len(df_hidran_aktif)),
        "hidran_privat_dikecualikan": int(len(df_hidran_privat)),
        "hidran_akses_perlu_cek_dihitung": int((~mask_rusak & mask_perlu_cek).sum()),
        "aturan_hidran_dihitung": "Tidak rusak dan bukan Kompleks/Privat (Umum + Perlu Cek)",
        "hidran_rusak": int(len(df_hidran_rusak)),
        "hidran_rusak_daftar": df_hidran_rusak[["id_hidran", "kecamatan", "kelurahan", "nama_lokasi", "alamat", "latitude", "longitude"]].to_dict(orient="records"),
        "kejadian_aman_100m": n_aman_100,
        "kejadian_darurat_200m": n_darurat_200,
        "kejadian_blind_spot_gt200m": n_luar_200,
        "persen_blind_spot_gt200m": round(n_luar_200 / n_total_fire * 100.0, 2),
        "median_jarak_hidran_m": round(float(np.median(min_dist_fire_m)), 1),
        "jumlah_usulan_hidran_baru": int(len(df_rekom)),
        "titik_api_baru_tercakup_200m": total_baru_tercakup,
        "proyeksi_persen_tercakup_setelah_usulan": round(cakupan_setelah / n_total_fire * 100.0, 2),
        "sensitivitas_cakupan": sensitivitas_cakupan
    },
    "perbandingan_kecamatan": kec_stats.to_dict(orient="records"),
    "proporsi_penyebab_jakbar": [
        {"penyebab": str(k), "jumlah": int(v)} for k, v in penyebab_counts.items()
    ]
}

with open(os.path.join(out_dir, "ringkasan_evaluasi_dan_grafik.json"), "w", encoding="utf-8") as ef:
    json.dump(ringkasan_evaluasi, ef, indent=2, ensure_ascii=False)


# ==============================================================================
# 6. GRAFIK EVALUASI MODEL & ANALISIS CAKUPAN HIDRAN (PNG UNTUK LAPORAN)
# ==============================================================================
fig, axes = plt.subplots(1, 2, figsize=(14, 5.8))
labels_order = ["Rendah", "Sedang", "Tinggi"]
cm = confusion_matrix(df_jb["kelas_risiko"], df_jb["prediksi_kelas_rf"], labels=labels_order)
sns.heatmap(cm, annot=True, fmt="d", cmap="YlOrRd", cbar=False,
            xticklabels=labels_order, yticklabels=labels_order, ax=axes[0])
axes[0].set_title("Confusion Matrix Random Forest Bebas Leakage (56 Kel. Jakbar)")
axes[0].set_xlabel("Prediksi Kelas Kerawanan")
axes[0].set_ylabel("Kelas Empiris Aktual (2025-2026)")

importances = pd.Series(rf_clf.feature_importances_, index=feature_cols).sort_values(ascending=True)
importances.plot(kind="barh", color="#d95f02", ax=axes[1])
axes[1].set_title("Feature Importance (Fitur Eksogen Demografi & Infrastruktur)")
axes[1].set_xlabel("Bobot Kepentingan Fitur (Gini Importance)")

plt.tight_layout()
plt.savefig(os.path.join(out_dir, "grafik_evaluasi_random_forest_jakbar.png"), dpi=150)
plt.close()

print("=" * 72)
print("Pemodelan v3.2.0 Selesai! File diperbarui di folder 04_models_and_reports:")
print("  - rekomendasi_titik_hidran_baru.csv & .geojson (road-snapped + objek vital)")
print("  - ringkasan_evaluasi_dan_grafik.json")
print("  - dataset_rf_jakbar_56_kelurahan_zscore_hasil.csv")
print("  - hotspot_clusters_jakbar.geojson")
print("  - grafik_evaluasi_random_forest_jakbar.png")