import { pool } from '../pool.js';

const WASTE_CLASSES = [
  {
    code: 'cardboard_box',
    displayName: 'Kardus',
    category: 'Daur ulang',
    sorting: 'Lepaskan lakban dan klip logam sebelum disalurkan.',
    handling: 'Pisahkan dari sampah basah, lipat, dan simpan dalam kondisi kering.',
  },
  {
    code: 'e_waste_hazard',
    displayName: 'Limbah Elektronik / B3',
    category: 'Limbah elektronik/B3 khusus',
    sorting: 'Keluarkan baterai dari perangkat jika memungkinkan. Bungkus bagian yang tajam atau pecah.',
    handling: 'Jangan campurkan dengan sampah rumah tangga biasa. Arahkan ke fasilitas yang sesuai.',
  },
  {
    code: 'glass_container',
    displayName: 'Wadah Kaca',
    category: 'Daur ulang',
    sorting: 'Lepaskan label kertas dan tutup logam. Bungkus kaca pecah dengan kertas tebal.',
    handling: 'Pisahkan dari material lain dan simpan dalam wadah aman agar tidak melukai petugas.',
  },
  {
    code: 'hdpe_rigid',
    displayName: 'HDPE Kaku',
    category: 'Daur ulang',
    sorting: 'Periksa kode daur ulang (simbol 2) jika terlihat pada permukaan wadah.',
    handling: 'Cuci dan keringkan. Pisahkan dari plastik tipis atau multilayer.',
  },
  {
    code: 'ldpe_containers',
    displayName: 'LDPE',
    category: 'Daur ulang',
    sorting: 'Beberapa fasilitas menolak plastik tipis karena nilai jual rendah, konfirmasi sebelum dikirim.',
    handling: 'Pastikan bersih dari sisa makanan. Lipat rapi untuk mengurangi volume.',
  },
  {
    code: 'metal_scrap',
    displayName: 'Logam',
    category: 'Daur ulang',
    sorting: 'Lepaskan label kertas dari kaleng. Tekan kaleng aluminium untuk hemat ruang.',
    handling: 'Pisahkan berdasarkan jenis logam apabila memungkinkan.',
  },
  {
    code: 'organic_animal',
    displayName: 'Organik Hewani',
    category: 'Organik',
    sorting: 'Tulang besar dapat memperlambat proses komposting, konfirmasi ke fasilitas.',
    handling: 'Tangani secara higienis dan pisahkan dari material daur ulang.',
  },
  {
    code: 'organic_food',
    displayName: 'Sisa Makanan',
    category: 'Organik',
    sorting: 'Salurkan ke pengolah komposting atau maggot dalam waktu kurang dari 24 jam untuk mencegah bau.',
    handling: 'Pisahkan dari material anorganik dan arahkan ke pengolahan organik yang sesuai.',
  },
  {
    code: 'paper_contaminated',
    displayName: 'Kertas Tercemar',
    category: 'Residu/penanganan khusus',
    sorting: 'Pisahkan dari kertas kering agar tidak mencemari kertas berkualitas tinggi.',
    handling: 'Tidak dapat didaur ulang menjadi kertas baru. Pertimbangkan untuk komposting jika terkontaminasi makanan nabati.',
  },
  {
    code: 'paper_high_grade',
    displayName: 'Kertas High Grade',
    category: 'Daur ulang',
    sorting: 'Luruskan lipatan dan singkirkan klip logam sebelum disalurkan.',
    handling: 'Pisahkan dari kertas berwarna, koran, dan kertas tercemar. Jaga tetap kering.',
  },
  {
    code: 'pet_bottle',
    displayName: 'Botol PET',
    category: 'Daur ulang',
    sorting: 'Tekan botol untuk hemat ruang penyimpanan sebelum disalurkan ke bank sampah.',
    handling: 'Kosongkan isi, bilas jika diperlukan, dan pisahkan dari tutup atau label sesuai ketentuan penerima.',
  },
  {
    code: 'pp_rigid',
    displayName: 'PP Kaku',
    category: 'Daur ulang',
    sorting: 'Susun gelas plastik agar ringkas dan hindari pecah yang mencampur material.',
    handling: 'Cuci bersih dari sisa makanan dan minyak. Pisahkan dari plastik berkode lain.',
  },
  {
    code: 'ps_eps',
    displayName: 'PS / EPS',
    category: 'Daur ulang bersyarat',
    sorting: 'Pastikan bebas dari sisa makanan. Konfirmasi penerimaan sebelum dikirim.',
    handling: 'Hanya sebagian kecil fasilitas yang menerima styrofoam karena nilai daur ulang rendah.',
  },
  {
    code: 'pvc_material',
    displayName: 'PVC',
    category: 'Daur ulang bersyarat',
    sorting: 'PVC yang tercampur dengan PET dapat merusak batch daur ulang, pastikan pemisahan tegas.',
    handling: 'Pisahkan dari plastik lain karena proses daur ulang berbeda.',
  },
  {
    code: 'sanitary_residual',
    displayName: 'Sanitasi / Residu',
    category: 'Residu',
    sorting: 'Pisahkan dari material anorganik yang masih bernilai untuk menghindari kontaminasi.',
    handling: 'Bungkus dengan aman dan pisahkan dari sampah daur ulang.',
  },
];

const MATERIAL_MAPPINGS = [
  ['Kardus', 'cardboard_box', 'verified', 'Kardus gelombang berbasis kertas.'],
  ['Gabruk (Emberan,Kaleng,Gelas,Botol,dll)', null, 'unmapped', 'Gabungan material campuran, perlu dipilah per komponen.'],
  ['Botol Bersih', 'pet_bottle', 'conditional', 'Umumnya botol PET, jenis polimer tidak dinyatakan pada sumber.'],
  ['Tutup Botol', 'hdpe_rigid', 'conditional', 'Tutup botol umumnya HDPE atau PP, perlu verifikasi fisik.'],
  ['Galon Le Mineral', 'pet_bottle', 'conditional', 'Galon merek ini dipasarkan sebagai PET, belum diverifikasi pada sumber harga.'],
  ['Buku', 'paper_high_grade', 'verified', 'Kertas cetak berkualitas.'],
  ['Gelas A', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Duplek', 'cardboard_box', 'conditional', 'Duplex board berbasis kertas, bukan karton gelombang.'],
  ['Kertas HVS/Putihan', 'paper_high_grade', 'verified', 'Kertas putih berkualitas tinggi.'],
  ['Kaleng', 'metal_scrap', 'verified', 'Kaleng logam.'],
  ['Naso', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Besi', 'metal_scrap', 'verified', 'Besi.'],
  ['Ember Warna', 'hdpe_rigid', 'conditional', 'Ember plastik kaku, polimer belum dinyatakan.'],
  ['Botol Beling', 'glass_container', 'verified', 'Botol kaca.'],
  ['Plastik Bodong A', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Gelas B', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Majalah', 'paper_high_grade', 'conditional', 'Kertas majalah berlapis, nilai daur ulang lebih rendah.'],
  ['kabin', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Tutup Galon', 'hdpe_rigid', 'conditional', 'Tutup galon umumnya HDPE atau PP, perlu verifikasi fisik.'],
  ['Polybag / Asoy', 'ldpe_containers', 'conditional', 'Polybag umumnya LDPE, istilah Asoy belum terverifikasi.'],
  ['Ember Hitam', 'hdpe_rigid', 'conditional', 'Ember plastik kaku, polimer belum dinyatakan.'],
  ['Aluminium Rongsok', 'metal_scrap', 'verified', 'Aluminium bekas.'],
  ['Gelas Kopi', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Galon Aqua', null, 'unmapped', 'Galon guna ulang berbahan PC, tidak termasuk 15 kelas YOLO.'],
  ['Plastik Bening Campur (PBC)', 'ldpe_containers', 'conditional', 'Plastik film campuran, komposisi belum terverifikasi.'],
  ['Bodong B / Kotor', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Inject', null, 'unmapped', 'Istilah grade plastik, kelas belum terverifikasi.'],
  ['Mainan', null, 'unmapped', 'Mainan plastik campuran, polimer belum terverifikasi.'],
  ['Gelas Kotor', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Paralon', 'pvc_material', 'verified', 'Pipa PVC.'],
  ['Botol Kotor', 'pet_bottle', 'conditional', 'Umumnya botol PET, jenis polimer tidak dinyatakan.'],
  ['Alumunium', 'metal_scrap', 'verified', 'Aluminium.'],
  ['Ale ale', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Minyak Jelantah', null, 'unmapped', 'Tidak termasuk 15 kelas YOLO.'],
  ['Impact', null, 'unmapped', 'Istilah grade plastik, kelas belum terverifikasi.'],
  ['Koran', 'paper_high_grade', 'conditional', 'Kertas koran kelas lebih rendah.'],
  ['HD/PK', null, 'unmapped', 'Singkatan belum terverifikasi.'],
  ['Aluminium Kuali/Wajan', 'metal_scrap', 'verified', 'Aluminium peralatan masak.'],
  ['PS Bening', 'ps_eps', 'verified', 'Polystyrene bening.'],
  ['Bodong Warna', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Stainless', 'metal_scrap', 'verified', 'Baja nirkarat.'],
  ['Aluminium Panci', 'metal_scrap', 'verified', 'Aluminium peralatan masak.'],
  ['Gabruk B', null, 'unmapped', 'Gabungan material campuran, perlu dipilah per komponen.'],
  ['Karpet', null, 'unmapped', 'Karpet campuran serat, kelas belum terverifikasi.'],
  ['Kawat', 'metal_scrap', 'conditional', 'Kawat logam dapat berlapis plastik.'],
  ['Akrilik', null, 'unmapped', 'Akrilik tidak termasuk 15 kelas YOLO.'],
  ['Kulit Kabel', null, 'unmapped', 'Isolasi kabel bercampur logam, perlu penanganan khusus.'],
  ['CD', null, 'unmapped', 'Cakram polikarbonat, tidak termasuk 15 kelas YOLO.'],
  ['Tembaga', 'metal_scrap', 'verified', 'Tembaga.'],
  ['PE Bening', 'ldpe_containers', 'conditional', 'Plastik PE, kode polimer belum dinyatakan.'],
  ['Seng', 'metal_scrap', 'verified', 'Lembaran seng.'],
  ['Multi Layer Plastik (MLP)', null, 'unmapped', 'Plastik multilayer sulit didaur ulang.'],
  ['PK Sendok', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['Ember Cor', 'hdpe_rigid', 'conditional', 'Ember plastik kaku, polimer belum dinyatakan.'],
  ['PS Warna', 'ps_eps', 'verified', 'Polystyrene berwarna.'],
  ['Aluminium Siku', 'metal_scrap', 'verified', 'Aluminium profil.'],
  ['Accu / Aki', 'e_waste_hazard', 'conditional', 'Aki mengandung bahan berbahaya, penanganan khusus.'],
  ['PET B (botol warna)', 'pet_bottle', 'verified', 'Botol PET berwarna.'],
  ['Gelas Warna / Monti', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Kuningan', 'metal_scrap', 'verified', 'Kuningan.'],
  ['Gelas A (gelas bersih/bening)', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['babet', null, 'unmapped', 'Istilah lokal bank sampah, padanan material belum terverifikasi.'],
  ['PC', null, 'unmapped', 'Polikarbonat tidak termasuk 15 kelas YOLO.'],
  ['PET A (botol putih/bersih)', 'pet_bottle', 'verified', 'Botol PET bening.'],
  ['Kresek', 'ldpe_containers', 'conditional', 'Kantong kresek umumnya LDPE.'],
  ['AL Plat', 'metal_scrap', 'verified', 'Lembaran aluminium.'],
  ['PE Kotor', 'ldpe_containers', 'conditional', 'Plastik PE terkontaminasi, kode polimer belum dinyatakan.'],
  ['Tembaga Bakar', 'metal_scrap', 'conditional', 'Tembaga hasil pembakaran, perlu verifikasi kualitas.'],
  ['Gelas B (gelas warna)', 'pp_rigid', 'conditional', 'Gelas plastik kaku, kode polimer tidak dinyatakan.'],
  ['Botol Oli', 'hdpe_rigid', 'conditional', 'Botol oli umumnya HDPE dan terkontaminasi minyak.'],
  ['Kristal', null, 'unmapped', 'Istilah tidak spesifik.'],
  ['Aluminium Batang', 'metal_scrap', 'verified', 'Aluminium batangan.'],
  ['Tembaga Merah', 'metal_scrap', 'verified', 'Tembaga.'],
  ['Karung', null, 'unmapped', 'Karung anyaman PP, bukan plastik kaku.'],
  ['Botol Biru', 'pet_bottle', 'conditional', 'Botol biru umumnya PET, jenis polimer belum diverifikasi.'],
  ['Logam lain-lain', 'metal_scrap', 'conditional', 'Logam campuran, jenis belum terverifikasi.'],
];

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const item of WASTE_CLASSES) {
      await client.query(
        `INSERT INTO waste_classes (class_code, class_name, display_name, category, sorting_instruction, handling_instruction)
         VALUES ($1, $1, $2, $3, $4, $5)
         ON CONFLICT (class_code) DO UPDATE SET
           display_name = EXCLUDED.display_name,
           category = EXCLUDED.category,
           sorting_instruction = EXCLUDED.sorting_instruction,
           handling_instruction = EXCLUDED.handling_instruction,
           updated_at = now()`,
        [item.code, item.displayName, item.category, item.sorting, item.handling],
      );
    }

    const { rows: classRows } = await client.query('SELECT id, class_code FROM waste_classes');
    const classIdByCode = new Map(classRows.map((row) => [row.class_code, row.id]));

    for (const [materialName, classCode, status, notes] of MATERIAL_MAPPINGS) {
      const wasteClassId = classCode === null ? null : classIdByCode.get(classCode);
      if (classCode !== null && wasteClassId === undefined) {
        throw new Error(`Kelas ${classCode} untuk material ${materialName} tidak ditemukan.`);
      }
      await client.query(
        `INSERT INTO material_mapping (waste_class_id, material_name, mapping_status, verification_notes)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (material_name) DO UPDATE SET
           waste_class_id = EXCLUDED.waste_class_id,
           mapping_status = EXCLUDED.mapping_status,
           verification_notes = EXCLUDED.verification_notes,
           updated_at = now()`,
        [wasteClassId ?? null, materialName, status, notes],
      );
    }

    await client.query('COMMIT');
    console.log(`Seed selesai: ${WASTE_CLASSES.length} kelas sampah, ${MATERIAL_MAPPINGS.length} mapping material.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
