export const FLOOD_PERIODS = [
  { key: '2019–2020', label: 'Okt 2019 – Sep 2020' },
  { key: '2023', label: 'Tahun 2023' },
  { key: '2024', label: 'Tahun 2024' },
  { key: '2025–2026', label: 'Jan – Sep 2025 dan Jan – Mar 2026' },
];

export const FLOOD_CLASS_COLORS = {
  'tidak tercatat': '#e3e1da',
  insidental: '#f2c94c',
  berulang: '#ee8b3a',
  kronis: '#b5302a',
};

export const FLOOD_CLASS_LABELS = {
  'tidak tercatat': 'Tidak tercatat',
  insidental: 'Insidental',
  berulang: 'Berulang',
  kronis: 'Kronis',
};

export const FLOOD_CLUSTER_COLORS = {
  'Hotspot 99%': '#d8402f',
  'Hotspot 95%': '#d8402f',
  'Hotspot 90%': '#d8402f',
  'Tidak signifikan': '#e3e1da',
  'Coldspot 90%': '#2a6fb0',
  'Coldspot 95%': '#2a6fb0',
  'Coldspot 99%': '#2a6fb0',
};

export const FLOOD_NEIGHBOR_COLORS = {
  'HH (hotspot)': '#d8402f',
  'LL (coldspot)': '#2a6fb0',
  'LH (outlier)': '#a6cfe5',
  'HL (outlier)': '#f4a14a',
  'Tidak signifikan': '#e3e1da',
};

export const FLOOD_DISTANCE_COLORS = {
  'Dekat kali - pompa berpotensi efektif': '#2a7a3b',
  'Cukup dekat - perlu kajian lanjutan': '#c98a1f',
  'Jauh dari kali - pertimbangkan solusi lain': '#b5302a',
};

export const FLOOD_PRIORITY_COLORS = {
  'Sangat tinggi': '#7a0177',
  Tinggi: '#c51b8a',
  Sedang: '#fa9fb5',
  Rendah: '#fde0ef',
};

export const FLOOD_DIRECTION_COLORS = {
  'Kajian berbasis sungai (pompa, dsb.)': '#2a7a3b',
  'Kajian drainase lokal (biopori, resapan, retensi)': '#7a4fa3',
};

export const FLOOD_LABELS = {
  'Hotspot 99%': 'Klaster rawan',
  'Hotspot 95%': 'Klaster rawan',
  'Hotspot 90%': 'Klaster rawan',
  'Coldspot 90%': 'Klaster jarang banjir',
  'Coldspot 95%': 'Klaster jarang banjir',
  'Coldspot 99%': 'Klaster jarang banjir',
  'Tidak signifikan': 'Tidak ada pola yang jelas',
  'HH (hotspot)': 'Sering banjir, tetangganya juga sering banjir',
  'LL (coldspot)': 'Jarang banjir, tetangganya juga jarang banjir',
  'HL (outlier)': 'Sering banjir, tetapi tetangganya jarang banjir',
  'LH (outlier)': 'Jarang banjir, tetapi tetangganya sering banjir',
  'Dekat kali - pompa berpotensi efektif': 'Dekat kali (< 250 m)',
  'Cukup dekat - perlu kajian lanjutan': 'Cukup dekat (250–750 m)',
  'Jauh dari kali - pertimbangkan solusi lain': 'Jauh dari kali (> 750 m)',
  'Kajian berbasis sungai (pompa, dsb.)': 'Diarahkan ke kajian sungai (pompa)',
  'Kajian drainase lokal (biopori, resapan, retensi)': 'Diarahkan ke kajian drainase lokal',
};

export function formatFloodNumber(value, digits = 0) {
  if (value === null || value === undefined) {
    return '–';
  }
  return Number(value).toLocaleString('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function scoreColor(score) {
  const low = [252, 239, 213];
  const high = [127, 13, 26];
  const ratio = Math.max(0, Math.min(1, score / 0.95));
  return `rgb(${low.map((value, index) => Math.round(value + (high[index] - value) * ratio)).join(',')})`;
}

function legendFrom(colors, labels = FLOOD_LABELS) {
  const entries = new Map();
  Object.entries(colors).forEach(([key, color]) => {
    const label = labels[key] ?? key;
    if (!entries.has(label)) {
      entries.set(label, { key: label, color, label });
    }
  });
  return [...entries.values()];
}

export const FLOOD_LAYER_GROUPS = [
  { key: 'pola', label: 'Pola banjir' },
  { key: 'mitigasi', label: 'Mitigasi' },
];

export const FLOOD_LAYERS = {
  kelas: {
    label: 'Kelas kekambuhan',
    group: 'pola',
    fill: (row) => FLOOD_CLASS_COLORS[row.kelas],
    legend: legendFrom(FLOOD_CLASS_COLORS, FLOOD_CLASS_LABELS),
    hint: 'Warna menunjukkan seberapa sering kelurahan banjir dalam 4 periode data. Merah tua = banjir di semua periode (kronis), oranye = 2–3 periode (berulang), kuning = 1 periode (insidental), abu-abu = tidak ada catatan.',
  },
  skor: {
    label: 'Skor kekambuhan',
    group: 'pola',
    fill: (row) => scoreColor(row.skor),
    legend: null,
    hint: 'Skor 0–1 menggabungkan seberapa sering banjir berulang (50%), berapa bulan banjir (25%), dan seberapa parah dampaknya (25%). Makin merah, makin sering dan parah.',
  },
  gi: {
    label: 'Klaster rawan',
    group: 'pola',
    fill: (row) => FLOOD_CLUSTER_COLORS[row.gi],
    legend: legendFrom(FLOOD_CLUSTER_COLORS),
    hint: 'Apakah kelurahan yang sering banjir berkumpul di wilayah yang sama? Merah = kelurahan ini dan tetangganya sama-sama sering banjir (klaster rawan). Biru = sama-sama jarang banjir. Abu-abu = belum ada pola yang jelas.',
  },
  lisa: {
    label: 'Pola tetangga',
    group: 'pola',
    fill: (row) => FLOOD_NEIGHBOR_COLORS[row.lisa],
    legend: legendFrom(FLOOD_NEIGHBOR_COLORS),
    hint: 'Merah = sering banjir, tetangganya juga. Biru tua = jarang banjir, tetangganya juga. Oranye = sering banjir padahal tetangganya jarang, sehingga mungkin ada penyebab setempat. Biru muda = jarang banjir padahal tetangganya sering. Abu-abu = belum ada pola yang jelas.',
  },
  jarak: {
    label: 'Jarak ke sungai',
    group: 'mitigasi',
    fill: (row) => FLOOD_DISTANCE_COLORS[row.kj],
    legend: legendFrom(FLOOD_DISTANCE_COLORS),
    hint: 'Warna menunjukkan seberapa dekat titik tengah kelurahan ke sungai atau kanal terdekat. Hijau = dekat (< 250 m), kuning = cukup dekat (250–750 m), merah = jauh (> 750 m). Ambang ini asumsi awal untuk diskusi, bukan standar teknis.',
  },
  p1: {
    label: 'Prioritas kajian sungai/kanal',
    group: 'mitigasi',
    fill: (row) => FLOOD_PRIORITY_COLORS[row.kP1],
    legend: legendFrom(FLOOD_PRIORITY_COLORS),
    hint: 'Kelurahan mana yang paling layak diprioritaskan untuk kajian solusi berbasis sungai (pompa air, dsb.)? Skor menggabungkan seberapa sering banjir dan seberapa dekat ke sungai (bobot 50:50). Makin gelap, makin diprioritaskan. Ini prioritas kajian, bukan jaminan pompa efektif.',
  },
  p2: {
    label: 'Prioritas kajian drainase lokal',
    group: 'mitigasi',
    fill: (row) => FLOOD_PRIORITY_COLORS[row.kP2],
    legend: legendFrom(FLOOD_PRIORITY_COLORS),
    hint: 'Kelurahan mana yang paling layak diprioritaskan untuk kajian drainase lokal (biopori, sumur resapan, kolam retensi)? Skor menggabungkan seberapa sering banjir dengan seberapa jauh dari sungai, karena pompa kurang cocok untuk kelurahan yang jauh dari sungai. Ini juga prioritas kajian, bukan keputusan akhir.',
  },
  jalur: {
    label: 'Arah kajian mitigasi',
    group: 'mitigasi',
    fill: (row) => FLOOD_DIRECTION_COLORS[row.jl],
    legend: legendFrom(FLOOD_DIRECTION_COLORS),
    hint: 'Warna menunjukkan skor mana yang lebih tinggi untuk kelurahan itu. Hijau = lebih cocok dikaji dulu lewat solusi berbasis sungai, ungu = lebih cocok dikaji dulu lewat drainase lokal. Ini saran awal dari mana kajian dimulai, bukan keputusan teknis.',
  },
};

export const FLOOD_LAYER_OPTIONS = Object.entries(FLOOD_LAYERS).map(([key, layer]) => ({
  key,
  label: layer.label,
  group: layer.group,
}));

export const FLOOD_NOTES = [
  'Hasil ini baru berdasarkan 4 periode data. Menambah data 2021 dan 2022 akan memperkuat kesimpulan.',
  'Kelurahan di bagian timur yang “tidak tercatat” bisa berarti memang jarang banjir, bisa juga pelaporannya kurang lengkap. Data ini belum bisa membedakan keduanya.',
  'Klaster rawan menandai kawasan, bukan kelurahan tunggal. Sebuah kelurahan bisa kronis tetapi tidak masuk klaster karena tetangganya jarang banjir. Itu bukan berarti kelurahan tersebut aman.',
  'Hanya tetangga di dalam Jakarta Barat yang dihitung, sehingga kelurahan di perbatasan bisa sedikit terpengaruh.',
  'Batas kelurahan dan garis sungai sudah disederhanakan untuk tampilan.',
  'Jarak ke sungai menunjukkan kedekatan fisik, bukan kelayakan teknis pompa. Elevasi, kapasitas kanal, debit, dan lahan tetap perlu dikaji ahli.',
  'Indikasi prioritas kajian memakai bobot 50:50 dan ambang jarak 250/750 m yang merupakan asumsi awal peneliti. Peringkatnya telah diuji pada dua skenario bobot lain (60:40 dan 40:60); hasilnya ada di berkas analisis.',
  'Titik rawan resmi 2024 dihitung dengan dua cara. Berdasarkan nama memakai kelurahan yang tertulis di berkas (30 titik). Berdasarkan koordinat memakai kelurahan tempat titik itu jatuh di peta (27 titik); 3 titik jatuh di luar batas kelurahan sehingga tidak dapat dinilai.',
  'Dari 30 titik, 12 titik (bertanda kuning di peta) namanya tidak cocok dengan lokasi koordinatnya: 9 jatuh di kelurahan lain dan 3 di luar batas kelurahan. Belum diketahui mana yang keliru, nama atau koordinatnya, karena berkas sumber tidak memuat alamat, jadi keduanya perlu diverifikasi ke sumber data.',
  'Jumlah titik di klaster rawan hampir sama pada kedua cara (10 dan 11), tetapi 5 titik berubah status antar cara: 2 titik keluar dari klaster dan 3 titik masuk. Angka ini deskriptif, bukan uji statistik, dan titik rawan hanya ada di 20 dari 56 kelurahan.',
];

export const FLOOD_GLOSSARY = [
  {
    term: 'Periode data',
    text: 'Data banjir terbagi menjadi 4 periode sesuai berkas sumber: 2019–2020 (Okt 2019 – Sep 2020), 2023, 2024, dan 2025–2026 (Jan – Sep 2025 dan Jan – Mar 2026). Periode 2023 dan 2024 tidak memuat data Oktober, dan data Oktober – Desember 2025 tidak tersedia. Data 2021 dan 2022 juga tidak tersedia.',
  },
  {
    term: 'Kelas kekambuhan',
    text: 'Kronis = banjir di 4 periode. Berulang = 2–3 periode. Insidental = 1 periode. Tidak tercatat = tidak ada catatan banjir.',
  },
  {
    term: 'Skor kekambuhan (0–1)',
    text: 'Satu angka ringkasan: seberapa sering banjir berulang (bobot 50%), berapa bulan banjir (25%), dan seberapa parah dampaknya (25%). Bobot ini asumsi peneliti. Peringkat 1 = kelurahan paling bermasalah.',
  },
  {
    term: 'Klaster rawan',
    text: 'Menilai sebuah kelurahan bersama tetangganya. “Klaster rawan” berarti kawasan itu lebih sering banjir daripada yang wajar jika banjir tersebar acak.',
  },
  {
    term: 'Pola tetangga',
    text: 'Setiap kelurahan dibandingkan dengan kelurahan di sekelilingnya. Merah = sering banjir dan tetangganya juga. Biru tua = jarang banjir dan tetangganya juga. Oranye = sering banjir padahal tetangganya jarang, sehingga mungkin ada penyebab setempat. Biru muda = jarang banjir padahal tetangganya sering. Abu-abu = belum ada pola yang jelas. Bedanya dengan Klaster rawan: lapisan ini juga menyoroti kelurahan yang berbeda dari lingkungannya.',
  },
  {
    term: 'Titik rawan resmi (titik di peta)',
    text: 'Lokasi rawan banjir dalam berkas data titik rawan. Hanya tahun 2024 yang digambar, karena berkas 2022 hanya berisi alamat tanpa koordinat. Pada sebagian titik, kelurahan yang tertulis tidak sama dengan kelurahan tempat koordinatnya jatuh, sehingga ada dua hitungan: menurut nama kelurahan di berkas dan menurut koordinat. Titik seperti ini ditandai kuning di peta dan perlu diverifikasi ke sumber data.',
  },
  {
    term: 'Jarak ke sungai',
    text: 'Jarak dari titik tengah kelurahan ke sungai atau kanal terdekat (data Peta Dasar 1:1000 DKI Jakarta). Untuk titik rawan, jarak dihitung langsung dari lokasi titiknya. Kategori: dekat (< 250 m), cukup dekat (250–750 m), jauh (> 750 m).',
  },
  {
    term: 'Indikasi prioritas kajian sungai/kanal dan drainase lokal',
    text: 'Kedua skor memiliki rentang nilai 0–1 dan digunakan sebagai indikasi awal untuk menentukan urutan kajian mitigasi. Perhitungan menggabungkan Skor Kekambuhan Banjir dan faktor jarak terhadap sungai atau kanal dengan bobot masing-masing 50%. Skor kajian sungai atau kanal lebih tinggi pada wilayah yang sering mengalami banjir dan relatif dekat dengan sungai atau kanal, sedangkan skor kajian drainase lokal lebih tinggi pada wilayah yang sering mengalami banjir dan relatif jauh dari sungai atau kanal.',
  },
  {
    term: 'Arah kajian mitigasi awal',
    text: 'Saran awal: kelurahan diarahkan ke kajian berbasis sungai atau kajian drainase lokal, mana yang skornya lebih tinggi.',
  },
];

export function getFloodNotes(row) {
  const notes = [];

  if (row.kelas === 'kronis' && !row.gi.startsWith('Hotspot')) {
    notes.push(
      'Banjir di semua periode, tetapi tetangga-tetangganya tidak sesering ini, sehingga tidak masuk klaster rawan. Bukan berarti wilayah ini aman.',
    );
  } else if (row.gi.startsWith('Hotspot') && row.np <= 1) {
    notes.push(
      'Masuk klaster rawan karena bersebelahan dengan kelurahan yang sering banjir, bukan karena kelurahan ini sendiri sering banjir.',
    );
  } else if (row.lisa.startsWith('HL')) {
    notes.push(
      'Kelurahan ini sering banjir padahal tetangganya jarang. Mungkin ada penyebab setempat yang perlu dicek.',
    );
  } else if (row.kelas === 'tidak tercatat') {
    notes.push(
      'Tidak ada catatan banjir di data. Bisa berarti memang jarang banjir, bisa juga pelaporannya kurang lengkap.',
    );
  }

  if (row.kelas === 'kronis' && row.jr < 250) {
    notes.push('Sering banjir dan dekat sungai: kandidat kajian solusi berbasis sungai (mis. pompa).');
  } else if (row.kelas === 'kronis' && row.jr > 750) {
    notes.push(
      'Sering banjir tetapi jauh dari sungai: pompa kurang cocok, pertimbangkan kajian drainase lokal (biopori, sumur resapan, kolam retensi).',
    );
  }

  return notes;
}

export function getFloodSummary(data) {
  const rows = data.kel;
  const chronicRows = rows.filter((row) => row.kelas === 'kronis');
  const hotspotNames = new Set(
    rows.filter((row) => row.gi.startsWith('Hotspot')).map((row) => row.n),
  );
  const pointsByName = data.pts.filter((point) => hotspotNames.has(point.ks)).length;
  const pointsWithCoords = data.pts.filter((point) => point.kk);
  const pointsByCoord = pointsWithCoords.filter((point) => hotspotNames.has(point.kk)).length;

  return {
    moran: data.moran.i,
    total: rows.length,
    chronic: chronicRows.length,
    hotspots: hotspotNames.size,
    chronicNearRiver: chronicRows.filter((row) => row.jr < 250).length,
    pointsInHotspots: pointsByName,
    pointsByNameInHotspots: pointsByName,
    pointsByCoordInHotspots: pointsByCoord,
    points: data.pts.length,
    pointsByCoord: pointsWithCoords.length,
    pointsMismatch: data.pts.filter((point) => point.st !== 'konsisten').length,
  };
}

export function createFloodProjection(kelurahan) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  kelurahan.forEach((row) => {
    row.g.forEach((polygon) => {
      polygon.forEach((ring) => {
        ring.forEach((coordinate) => {
          minLon = Math.min(minLon, coordinate[0]);
          maxLon = Math.max(maxLon, coordinate[0]);
          minLat = Math.min(minLat, coordinate[1]);
          maxLat = Math.max(maxLat, coordinate[1]);
        });
      });
    });
  });

  const width = 800;
  const longitudeScale = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const scale = width / ((maxLon - minLon) * longitudeScale);
  const height = Math.round((maxLat - minLat) * scale);

  function project([longitude, latitude]) {
    return [
      ((longitude - minLon) * longitudeScale * scale).toFixed(1),
      ((maxLat - latitude) * scale).toFixed(1),
    ];
  }

  return { width, height, project };
}

export function buildFloodPath(row, project) {
  return row.g
    .map((polygon) =>
      polygon.map((ring) => `M${ring.map((coordinate) => project(coordinate).join(',')).join('L')}Z`).join(''),
    )
    .join('');
}

export function buildFloodLinePath(line, project) {
  return `M${line.map((coordinate) => project(coordinate).join(',')).join('L')}`;
}

export function projectFloodPoint(point, project) {
  const [x, y] = project([point.lon, point.lat]);
  return { x: Number(x), y: Number(y) };
}

export function buildFloodPointPath(point, project) {
  const { x: px, y: py } = projectFloodPoint(point, project);
  return `M${px},${py - 6}L${px + 5.5},${py + 4.5}L${px - 5.5},${py + 4.5}Z`;
}
