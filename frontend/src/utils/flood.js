export const FLOOD_PERIODS = ['2020', '2023', '2024', '2025'];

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
  'Hotspot 99%': '#8e0b17',
  'Hotspot 95%': '#d8402f',
  'Hotspot 90%': '#f4a582',
  'Tidak signifikan': '#e3e1da',
  'Coldspot 90%': '#b9d3e6',
  'Coldspot 95%': '#6aa8d1',
  'Coldspot 99%': '#2a6fb0',
};

export const FLOOD_CLUSTER_LABELS = {
  'Hotspot 99%': 'Klaster rawan, yakin 99%',
  'Hotspot 95%': 'Klaster rawan, yakin 95%',
  'Hotspot 90%': 'Klaster rawan, yakin 90%',
  'Coldspot 90%': 'Klaster jarang banjir, yakin 90%',
  'Coldspot 95%': 'Klaster jarang banjir, yakin 95%',
  'Coldspot 99%': 'Klaster jarang banjir, yakin 99%',
  'Tidak signifikan': 'Tidak ada pola yang jelas',
  'HH (hotspot)': 'Sering banjir, tetangga juga',
  'LL (coldspot)': 'Jarang banjir, tetangga juga',
  'HL (outlier)': 'Sering banjir, tetangga jarang',
  'LH (outlier)': 'Jarang banjir, tetangga sering',
};

export const FLOOD_NEIGHBOR_COLORS = {
  'HH (hotspot)': '#d8402f',
  'LL (coldspot)': '#2a6fb0',
  'LH (outlier)': '#a6cfe5',
  'HL (outlier)': '#f4a14a',
  'Tidak signifikan': '#e3e1da',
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

function legendFrom(colors, labels) {
  return Object.entries(colors).map(([key, color]) => ({
    key,
    color,
    label: labels[key] ?? key,
  }));
}

export const FLOOD_LAYERS = {
  kelas: {
    label: 'Kelas kekambuhan',
    fill: (row) => FLOOD_CLASS_COLORS[row.kelas],
    legend: legendFrom(FLOOD_CLASS_COLORS, FLOOD_CLASS_LABELS),
    hint: 'Warna menunjukkan seberapa sering kelurahan banjir dalam 4 periode data. Merah tua = banjir di semua periode (kronis), oranye = 2–3 periode (berulang), kuning = 1 periode (insidental), abu-abu = tidak ada catatan.',
  },
  skor: {
    label: 'Skor kronis',
    fill: (row) => scoreColor(row.skor),
    legend: null,
    hint: 'Skor 0–1 menggabungkan seberapa sering banjir berulang (50%), berapa bulan banjir (25%), dan seberapa parah dampaknya (25%). Makin merah, makin sering dan parah.',
  },
  gi: {
    label: 'Klaster rawan',
    fill: (row) => FLOOD_CLUSTER_COLORS[row.gi],
    legend: legendFrom(FLOOD_CLUSTER_COLORS, FLOOD_CLUSTER_LABELS),
    hint: 'Merah = kelurahan ini dan tetangganya sama-sama sering banjir (klaster rawan). Biru = sama-sama jarang banjir. Abu-abu = belum ada pola yang jelas. Angka 90/95/99% adalah tingkat keyakinan bahwa pola itu bukan kebetulan.',
  },
  lisa: {
    label: 'Pola tetangga',
    fill: (row) => FLOOD_NEIGHBOR_COLORS[row.lisa],
    legend: legendFrom(FLOOD_NEIGHBOR_COLORS, FLOOD_CLUSTER_LABELS),
    hint: 'Merah = sering banjir, tetangga juga. Biru tua = jarang banjir, tetangga juga. Oranye = sering banjir, tetapi tetangganya jarang. Biru muda = jarang banjir, tetapi tetangganya sering. Abu-abu = tidak ada pola yang jelas.',
  },
};

export const FLOOD_LAYER_OPTIONS = Object.entries(FLOOD_LAYERS).map(([key, layer]) => ({
  key,
  label: layer.label,
}));

export const FLOOD_NOTES = [
  'Hasil ini baru berdasarkan 4 periode data. Menambah data 2021 dan 2022 akan memperkuat kesimpulan.',
  'Kelurahan di bagian timur yang “tidak tercatat” bisa berarti memang jarang banjir, bisa juga pelaporannya kurang lengkap. Data ini belum bisa membedakan keduanya.',
  'Klaster rawan menandai kawasan, bukan kelurahan tunggal. Sebuah kelurahan bisa kronis tetapi tidak masuk klaster karena tetangganya jarang banjir. Itu bukan berarti kelurahan tersebut aman.',
  'Hanya tetangga di dalam Jakarta Barat yang dihitung, sehingga kelurahan di perbatasan bisa sedikit terpengaruh.',
  'Peta tidak memuat jalan atau sungai. Batas kelurahan sudah disederhanakan untuk tampilan.',
  'Metode statistik di balik analisis ini: Moran’s I, Getis-Ord Gi*, dan Local Moran (LISA), dengan bobot ketetanggaan Queen, 9.999 permutasi, dan koreksi FDR.',
];

export const FLOOD_GLOSSARY = [
  {
    term: 'Periode data',
    text: 'Data banjir terbagi menjadi 4 periode sesuai berkas sumber: 2020 (Okt 2019–Sep 2020), 2023, 2024, dan 2025 (Jan–Sep 2025 ditambah Jan–Mar 2026). Data 2021 dan 2022 tidak tersedia.',
  },
  {
    term: 'Kelas kekambuhan',
    text: 'Kronis = banjir di 4 periode. Berulang = 2–3 periode. Insidental = 1 periode. Tidak tercatat = tidak ada catatan banjir.',
  },
  {
    term: 'Skor kronis (0–1)',
    text: 'Satu angka ringkasan: seberapa sering banjir berulang (bobot 50%), berapa bulan banjir (25%), dan seberapa parah dampaknya (25%). Bobot ini asumsi peneliti. Peringkat 1 = kelurahan paling bermasalah.',
  },
  {
    term: 'Tingkat pengelompokan banjir',
    text: 'Satu angka untuk seluruh Jakarta Barat. Nilai 0 berarti banjir tersebar acak, mendekati 1 berarti sangat mengelompok. Nilai 0,709 berarti kelurahan yang sering banjir cenderung bertetangga dengan kelurahan yang juga sering banjir.',
  },
  {
    term: 'Klaster rawan',
    text: 'Menilai sebuah kelurahan bersama tetangganya. “Klaster rawan” berarti kawasan itu lebih sering banjir daripada yang wajar jika banjir tersebar acak. Angka 90/95/99% adalah tingkat keyakinan bahwa pola tersebut bukan kebetulan.',
  },
  {
    term: 'Kekuatan pola',
    text: 'Angka di panel rincian. Makin jauh dari 0, makin kuat polanya. Positif = kawasan sering banjir, negatif = jarang banjir.',
  },
  {
    term: 'Lolos uji ketat',
    text: 'Karena 56 kelurahan diuji sekaligus, ada risiko sebagian tampak bermakna hanya karena kebetulan. Uji ketat ini memperberat syaratnya. Kelurahan yang tetap lolos hasilnya lebih dapat dipercaya.',
  },
  {
    term: 'Pola tetangga',
    text: 'Membandingkan setiap kelurahan dengan tetangganya, termasuk menandai kelurahan yang berbeda dari sekitarnya (sering banjir padahal tetangganya jarang, atau sebaliknya).',
  },
  {
    term: 'Titik rawan resmi (▲)',
    text: 'Lokasi rawan banjir dalam berkas data titik rawan. Hanya tahun 2024 yang digambar, karena berkas 2022 hanya berisi alamat tanpa koordinat. Sebagian koordinat 2024 bergeser ke kelurahan sebelah, sehingga ada dua hitungan: menurut nama kelurahan di berkas dan menurut koordinat.',
  },
];

export function getFloodNote(row) {
  if (row.kelas === 'kronis' && !row.gi.startsWith('Hotspot')) {
    return 'Banjir di semua periode, tetapi tetangga-tetangganya tidak sesering ini, sehingga tidak masuk klaster rawan. Bukan berarti wilayah ini aman.';
  }
  if (row.gi.startsWith('Hotspot') && row.np <= 1) {
    return 'Masuk klaster rawan karena bersebelahan dengan kelurahan yang sering banjir, bukan karena kelurahan ini sendiri sering banjir.';
  }
  if (row.lisa.startsWith('HL')) {
    return 'Kelurahan ini sering banjir padahal tetangganya jarang. Mungkin ada penyebab setempat yang perlu dicek.';
  }
  if (row.kelas === 'tidak tercatat') {
    return 'Tidak ada catatan banjir di data. Bisa berarti memang jarang banjir, bisa juga pelaporannya kurang lengkap.';
  }
  return '';
}

export function getFloodSummary(data) {
  const chronic = data.kel.filter((row) => row.kelas === 'kronis').length;
  const hotspots = data.kel.filter((row) => row.gi.startsWith('Hotspot')).length;
  const pointsInHotspots = data.pts.filter((point) => {
    const row = data.kel.find((item) => item.n === point.ks);
    return row?.gi.startsWith('Hotspot');
  }).length;

  return {
    moran: data.moran.i,
    total: data.kel.length,
    chronic,
    hotspots,
    pointsInHotspots,
    points: data.pts.length,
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

export function buildFloodPointPath(point, project) {
  const [x, y] = project([point.lon, point.lat]);
  const px = Number(x);
  const py = Number(y);
  return `M${px},${py - 6}L${px + 5.5},${py + 4.5}L${px - 5.5},${py + 4.5}Z`;
}
