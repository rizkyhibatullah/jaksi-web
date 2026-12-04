# Artefak Modul Kebakaran

Folder ini menyimpan artefak pemodelan modul Pencegahan Kebakaran Jakarta Barat untuk keperluan provenance dan reproduksibilitas.

| Berkas | Isi |
|---|---|
| `model_rf_pencegahan_jakbar.pkl` | Model Random Forest yang sudah dilatih |
| `dataset_rf_jakbar_56_kelurahan_zscore_hasil.csv` | Dataset fitur 56 kelurahan |
| `grafik_evaluasi_random_forest_jakbar.png` | Grafik evaluasi model |
| `st_dbscan_results.csv` | Hasil ST-DBSCAN |
| `jalankan_pemodelan.py` | Skrip pemodelan sumber |
| `requirements.txt` | Dependensi Python untuk menjalankan ulang pemodelan |

Artefak ini **tidak dimuat** oleh layanan `ai-service` utama dan tidak dipakai saat API kebakaran melayani permintaan. API hanya membaca hasil precomputed dari database `pilahin_kebakaran`.

Versi artefak saat ini berasal dari modul kebakaran v3.0.0:

- Random Forest 3 kelas memakai 5-Fold Stratified CV Pipeline bebas target leakage; ROC-AUC berbobot 0,7289.
- Random Forest biner risiko tinggi memiliki ROC-AUC 0,7603 dan F1 berbobot 0,7381.
- ST-DBSCAN menghasilkan 4 klaster dan 95 noise dengan silhouette coefficient 0,5926.
- Analisis hidran presisi (141 titik) dan 20 usulan MCLP berada di `data-gis/kebakaran/`, bukan di folder artefak model ini.

Sumber: modul kebakaran Jakarta Barat yang disediakan terpisah. Data yang dipakai aplikasi berada di `data-gis/kebakaran/`.
