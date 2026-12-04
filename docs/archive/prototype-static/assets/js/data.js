/* ============================================================
   PILAHIN JAKARTA - Mock Data
   Berbasis dokumen proyek: 15 kelas YOLO, fasilitas Jakarta Barat
   ============================================================ */

const WASTE_CLASSES = [
  { id: 1, code: 'cardboard_box', name: 'Kardus', category: 'Anorganik Bernilai', desc: 'Kardus gelombang dari kertas tebal.', handling: 'Lipat dan pipihkan kardus agar hemat ruang. Pastikan kardus dalam keadaan kering dan bebas dari sisa makanan atau cairan.', prepare: 'Lepaskan lakban dan klip logam sebelum disalurkan.', color: '#a16207' },
  { id: 2, code: 'e_waste_hazard', name: 'Limbah Elektronik / B3', category: 'B3 / e-Waste', desc: 'Perangkat elektronik dan limbah berbahaya seperti baterai, kabel, ponsel rusak, PCB.', handling: 'Pisahkan dari sampah rumah tangga biasa. Salurkan ke fasilitas B3 terverifikasi, jangan dibakar atau dibongkar sembarangan.', prepare: 'Keluarkan baterai dari perangkat jika memungkinkan. Bungkus bagian yang tajam atau pecah.', color: '#b91c1c', warning: 'Material berbahaya. Hindari kontak langsung dengan komponen yang bocor atau berkarat.' },
  { id: 3, code: 'glass_container', name: 'Wadah Kaca', category: 'Anorganik Bernilai', desc: 'Botol dan wadah dari kaca bening atau berwarna.', handling: 'Bilas dengan air untuk menghilangkan sisa isi. Pisahkan kaca bening dengan kaca berwarna bila fasilitas meminta.', prepare: 'Lepaskan label kertas dan tutup logam. Bungkus kaca pecah dengan kertas tebal.', color: '#0891b2' },
  { id: 4, code: 'hdpe_rigid', name: 'HDPE Kaku', category: 'Anorganik Bernilai', desc: 'Plastik kaku seperti galon, ember, dan tutup botol tebal yang tergolong HDPE.', handling: 'Cuci dan keringkan. Pisahkan dari plastik tipis atau multilayer.', prepare: 'Periksa kode daur ulang (simbol 2) jika terlihat pada permukaan wadah.', color: '#0e7490' },
  { id: 5, code: 'ldpe_containers', name: 'LDPE', category: 'Anorganik Bernilai', desc: 'Plastik lebih tipis seperti kantong dan wadah fleksibel berkode 4.', handling: 'Pastikan bersih dari sisa makanan. Lipat rapi untuk mengurangi volume.', prepare: 'Beberapa fasilitas menolak plastik tipis karena nilai jual rendah, konfirmasi sebelum dikirim.', color: '#65a30d' },
  { id: 6, code: 'metal_scrap', name: 'Logam', category: 'Anorganik Bernilai', desc: 'Kaleng minuman, besi, tembaga, dan material logam lainnya.', handling: 'Bilas kaleng dari sisa minuman. Pisahkan logam ferrous dan non-ferrous bila fasilitas meminta.', prepare: 'Lepaskan label kertas dari kaleng. Tekan kaleng aluminium untuk hemat ruang.', color: '#737373' },
  { id: 7, code: 'organic_animal', name: 'Organik Hewani', category: 'Organik', desc: 'Sisa material hewani seperti tulang, cangkang, dan sisa makanan hewani.', handling: 'Pisahkan dari plastik dan kemasan. Salurkan ke fasilitas komposting yang menerima material hewani.', prepare: 'Tulang besar dapat memperlambat proses komposting, konfirmasi ke fasilitas.', color: '#a16207' },
  { id: 8, code: 'organic_food', name: 'Sisa Makanan', category: 'Organik', desc: 'Sisa makanan nabati dan hewani yang dapat terurai secara biologis.', handling: 'Pisahkan dari plastik, kertas, dan material anorganik. Tiriskan cairan berlebih.', prepare: 'Salurkan ke pengolah komposting atau maggot dalam waktu kurang dari 24 jam untuk mencegah bau.', color: '#84cc16' },
  { id: 9, code: 'paper_contaminated', name: 'Kertas Tercemar', category: 'Residu', desc: 'Kertas yang terkena minyak, makanan, atau cairan sehingga sulit didaur ulang.', handling: 'Tidak dapat didaur ulang menjadi kertas baru. Pertimbangkan untuk komposting jika terkontaminasi makanan nabati.', prepare: 'Pisahkan dari kertas kering agar tidak mencemari kertas berkualitas tinggi.', color: '#78716c' },
  { id: 10, code: 'paper_high_grade', name: 'Kertas High Grade', category: 'Anorganik Bernilai', desc: 'Kertas HVS, kantor, dan kertas putih berkualitas tinggi tanpa kontaminasi.', handling: 'Pisahkan dari kertas berwarna, koran, dan kertas tercemar. Jaga tetap kering.', prepare: 'Luruskan lipatan dan singkirkan klip logam sebelum disalurkan.', color: '#525252' },
  { id: 11, code: 'pet_bottle', name: 'Botol PET', category: 'Anorganik Bernilai', desc: 'Botol air mineral dan minuman ringan berbahan polyethylene terephthalate (kode 1).', handling: 'Kosongkan isi botol, bilas, dan keringkan. Pisahkan dari tutup dan label jika fasilitas meminta.', prepare: 'Tekan botol untuk hemat ruang penyimpanan sebelum disalurkan ke bank sampah.', color: '#0ea5e9' },
  { id: 12, code: 'pp_rigid', name: 'PP Kaku', category: 'Anorganik Bernilai', desc: 'Gelas plastik kaku, wadah makanan, dan tutup berbahan polypropylene (kode 5).', handling: 'Cuci bersih dari sisa makanan dan minyak. Pisahkan dari plastik berkode lain.', prepare: 'Susun gelas plastik agar ringkas dan hindari pecah yang mencampur material.', color: '#16a34a' },
  { id: 13, code: 'ps_eps', name: 'PS / EPS', category: 'Anorganik Bernilai', desc: 'Styrofoam dan expanded polystyrene (kode 6).', handling: 'Hanya sebagian kecil fasilitas yang menerima styrofoam karena nilai daur ulang rendah.', prepare: 'Pastikan bebas dari sisa makanan. Konfirmasi penerimaan sebelum dikirim.', color: '#94a3b8', warning: 'Beberapa bank sampah menolak PS/EPS. Selalu cek status penerimaan fasilitas.' },
  { id: 14, code: 'pvc_material', name: 'PVC', category: 'Anorganik Bernilai', desc: 'Material berbahan polyvinyl chloride (kode 3), seperti pipa, selang, dan kemasan.', handling: 'Pisahkan dari plastik lain karena proses daur ulang berbeda.', prepare: 'PVC yang tercampur dengan PET dapat merusak batch daur ulang, pastikan pemisahan tegas.', color: '#9333ea' },
  { id: 15, code: 'sanitary_residual', name: 'Sanitasi / Residu', category: 'Residu', desc: 'Popok, tissue terpakai, masker bekas, dan residu sanitasi lainnya.', handling: 'Bungkus rapat dan buang ke tempat sampah residu. Tidak boleh didaur ulang.', prepare: 'Pisahkan dari material anorganik yang masih bernilai untuk menghindari kontaminasi.', color: '#57534e', warning: 'Material residu tidak boleh masuk ke bank sampah. Salurkan ke TPS atau TPA melalui jalur reguler.' },
];

const FACILITIES = [
  { id: 1, name: 'Bank Sampah Induk Cengkareng', type: 'BSI', address: 'Jl. Kamal Raya No. 12', subdistrict: 'Cengkareng Barat', district: 'Cengkareng', lat: -6.1496, lng: 106.7320, status: 'Aktif', verified: '2025-10-12', materials: ['pet_bottle', 'hdpe_rigid', 'pp_rigid', 'metal_scrap', 'cardboard_box', 'paper_high_grade', 'glass_container'] },
  { id: 2, name: 'BSU Bina Mandiri Kebon Jeruk', type: 'BSU', address: 'Jl. Kebon Jeruk Raya No. 88', subdistrict: 'Kebon Jeruk', district: 'Kebon Jeruk', lat: -6.1966, lng: 106.7814, status: 'Aktif', verified: '2025-11-02', materials: ['pet_bottle', 'cardboard_box', 'paper_high_grade', 'metal_scrap', 'ldpe_containers'] },
  { id: 3, name: 'BSU Wijaya Kusuma Palmerah', type: 'BSU', address: 'Jl. Palmerah Barat No. 24', subdistrict: 'Palmerah', district: 'Palmerah', lat: -6.2054, lng: 106.7983, status: 'Aktif', verified: '2025-09-28', materials: ['pet_bottle', 'pp_rigid', 'organic_food', 'hdpe_rigid'] },
  { id: 4, name: 'TPS3R Grogol Petamburan', type: 'TPS3R', address: 'Jl. Latumenten No. 45', subdistrict: 'Grogol Utara', district: 'Grogol Petamburan', lat: -6.1638, lng: 106.7893, status: 'Aktif', verified: '2025-10-19', materials: ['organic_food', 'organic_animal', 'cardboard_box', 'plastic_film'] },
  { id: 5, name: 'BSU Menteng Tenggara Mandiri', type: 'BSU', address: 'Jl. Menteng Tenggara No. 7', subdistrict: 'Menteng Tenggara', district: 'Grogol Petamburan', lat: -6.1748, lng: 106.7822, status: 'Tutup Sementara', verified: '2025-08-15', materials: ['pet_bottle', 'glass_container', 'metal_scrap', 'paper_high_grade'] },
  { id: 6, name: 'Bank Sampah Eco Tamansari', type: 'BSU', address: 'Jl. Tamansari No. 14', subdistrict: 'Tomang', district: 'Grogol Petamburan', lat: -6.1768, lng: 106.8038, status: 'Aktif', verified: '2025-11-05', materials: ['pet_bottle', 'hdpe_rigid', 'pp_rigid', 'ps_eps', 'metal_scrap', 'cardboard_box', 'paper_high_grade'] },
  { id: 7, name: 'BSU Palmerah Hijau Lestari', type: 'BSU', address: 'Jl. Palmerah Selatan No. 33', subdistrict: 'Palmerah', district: 'Palmerah', lat: -6.2145, lng: 106.8038, status: 'Aktif', verified: '2025-10-30', materials: ['pet_bottle', 'ldpe_containers', 'metal_scrap', 'pvc_material'] },
  { id: 8, name: 'TPS3R Kembangan Utara', type: 'TPS3R', address: 'Jl. Meruya Ilir No. 21', subdistrict: 'Meruya Utara', district: 'Kembangan', lat: -6.1869, lng: 106.7530, status: 'Aktif', verified: '2025-09-10', materials: ['organic_food', 'organic_animal', 'cardboard_box', 'plastic_film', 'paper_contaminated'] },
  { id: 9, name: 'Bank Sampah Mandiri Cengkareng Timur', type: 'BSU', address: 'Jl. Raya Cengkareng No. 110', subdistrict: 'Cengkareng Timur', district: 'Cengkareng', lat: -6.1550, lng: 106.7440, status: 'Aktif', verified: '2025-11-01', materials: ['pet_bottle', 'hdpe_rigid', 'metal_scrap', 'glass_container', 'paper_high_grade', 'cardboard_box'] },
  { id: 10, name: 'BSU Kalideres Sejahtera', type: 'BSU', address: 'Jl. Kalideres No. 19', subdistrict: 'Kalideres', district: 'Kalideres', lat: -6.1681, lng: 106.7089, status: 'Aktif', verified: '2025-10-22', materials: ['pet_bottle', 'pp_rigid', 'ps_eps', 'cardboard_box'] },
  { id: 11, name: 'TPS3R Sektor 8 Tambora', type: 'TPS3R', address: 'Jl. Tambora No. 8', subdistrict: 'Tambora', district: 'Tambora', lat: -6.1398, lng: 106.8110, status: 'Aktif', verified: '2025-09-19', materials: ['organic_food', 'organic_animal', 'sanitary_residual', 'plastic_film'] },
  { id: 12, name: 'Bank Sampah Induk Taman Surya', type: 'BSI', address: 'Jl. Taman Surya No. 3', subdistrict: 'Taman Surya', district: 'Cengkareng', lat: -6.1417, lng: 106.7260, status: 'Aktif', verified: '2025-11-08', materials: ['pet_bottle', 'hdpe_rigid', 'pp_rigid', 'ldpe_containers', 'metal_scrap', 'glass_container', 'cardboard_box', 'paper_high_grade'] },
];

const PRICES = {
  cardboard_box:    { ref: 1800, min: 1500, max: 2200, samples: 9, last_update: '2025-11-08' },
  e_waste_hazard:    { ref: null, min: null, max: null, samples: 0, last_update: null },
  glass_container:   { ref: 800,  min: 500,  max: 1200, samples: 6, last_update: '2025-11-05' },
  hdpe_rigid:        { ref: 2500, min: 2000, max: 3000, samples: 8, last_update: '2025-11-06' },
  ldpe_containers:   { ref: 1200, min: 800,  max: 1500, samples: 5, last_update: '2025-10-30' },
  metal_scrap:       { ref: 8500, min: 5000, max: 13000, samples: 11, last_update: '2025-11-07' },
  organic_animal:    { ref: null, min: null, max: null, samples: 0, last_update: null },
  organic_food:      { ref: null, min: null, max: null, samples: 0, last_update: null },
  paper_contaminated:{ ref: null, min: null, max: null, samples: 0, last_update: null },
  paper_high_grade:  { ref: 3200, min: 2800, max: 3800, samples: 9, last_update: '2025-11-07' },
  pet_bottle:        { ref: 3000, min: 2500, max: 3500, samples: 12, last_update: '2025-11-08' },
  pp_rigid:          { ref: 2200, min: 1800, max: 2600, samples: 7, last_update: '2025-11-04' },
  ps_eps:            { ref: 1500, min: 1000, max: 2000, samples: 3, last_update: '2025-10-28' },
  pvc_material:      { ref: 1800, min: 1500, max: 2200, samples: 4, last_update: '2025-10-26' },
  sanitary_residual: { ref: null, min: null, max: null, samples: 0, last_update: null },
};

const DETECTION_RESULT = {
  image: 'gambar botol plastik dan kardus',
  detected_at: '2025-11-14 09:42',
  objects: [
    { class: 'pet_bottle', name: 'Botol PET', confidence: 0.92, bbox: { x: 12, y: 18, w: 30, h: 60 } },
    { class: 'pet_bottle', name: 'Botol PET', confidence: 0.86, bbox: { x: 44, y: 22, w: 28, h: 56 } },
    { class: 'pet_bottle', name: 'Botol PET', confidence: 0.78, bbox: { x: 72, y: 26, w: 22, h: 50 } },
    { class: 'cardboard_box', name: 'Kardus', confidence: 0.81, bbox: { x: 6, y: 70, w: 88, h: 24 } },
  ],
  total: 4,
};

const RECENT_REPORTS = [
  { id: 'DET-2417', user: 'Andi Pratama', objects: 3, classes: ['pet_bottle', 'cardboard_box'], time: '09:42', status: 'Selesai' },
  { id: 'DET-2416', user: 'Siti Mariam', objects: 1, classes: ['organic_food'], time: '09:15', status: 'Selesai' },
  { id: 'DET-2415', user: 'Budi Santoso', objects: 2, classes: ['metal_scrap'], time: '08:58', status: 'Selesai' },
  { id: 'DET-2414', user: 'Nurul Hidayah', objects: 4, classes: ['pet_bottle', 'hdpe_rigid'], time: '08:31', status: 'Selesai' },
  { id: 'DET-2413', user: 'Joko Widodo', objects: 1, classes: ['e_waste_hazard'], time: '07:55', status: 'Review' },
  { id: 'DET-2412', user: 'Rina Anggraini', objects: 2, classes: ['glass_container'], time: '07:22', status: 'Selesai' },
];

const PRICE_OVERVIEW = [
  { material: 'Kardus', price: 'Rp 1.800', unit: '/kg', trend: '+3.2%', verified: 9 },
  { material: 'Botol PET', price: 'Rp 3.000', unit: '/kg', trend: '+1.5%', verified: 12 },
  { material: 'Logam', price: 'Rp 8.500', unit: '/kg', trend: '+5.8%', verified: 11 },
  { material: 'Kertas High Grade', price: 'Rp 3.200', unit: '/kg', trend: '-0.8%', verified: 9 },
  { material: 'HDPE Kaku', price: 'Rp 2.500', unit: '/kg', trend: '+0.4%', verified: 8 },
  { material: 'PP Kaku', price: 'Rp 2.200', unit: '/kg', trend: '+1.1%', verified: 7 },
];

const DATASET_STATS = {
  total: 25979,
  classes: 15,
  top: { name: 'hdpe_rigid', count: 5963, percent: 22.9 },
  bottom: { name: 'paper_high_grade', count: 459, percent: 1.8 },
  distribution: [
    { code: 'hdpe_rigid', count: 5963 },
    { code: 'pvc_material', count: 2481 },
    { code: 'pet_bottle', count: 2461 },
    { code: 'organic_food', count: 2732 },
    { code: 'metal_scrap', count: 1986 },
    { code: 'e_waste_hazard', count: 1099 },
    { code: 'glass_container', count: 893 },
    { code: 'sanitary_residual', count: 977 },
    { code: 'ldpe_containers', count: 1578 },
    { code: 'organic_animal', count: 1545 },
    { code: 'ps_eps', count: 1478 },
    { code: 'pp_rigid', count: 1311 },
    { code: 'paper_contaminated', count: 515 },
    { code: 'cardboard_box', count: 501 },
    { code: 'paper_high_grade', count: 459 },
  ]
};

const JAKARTA_BARAT_CENTER = [-6.1797, 106.7800];
const USER_LOCATION = [-6.1966, 106.7814];

/* Helper */
function formatRp(n) {
  if (n === null || n === undefined) return 'Belum tersedia';
  return 'Rp ' + n.toLocaleString('id-ID');
}

function findClass(code) {
  return WASTE_CLASSES.find(c => c.code === code);
}

function facilityTypeName(t) {
  return { BSU: 'Bank Sampah Unit', BSI: 'Bank Sampah Induk', TPS3R: 'TPS3R' }[t] || t;
}
