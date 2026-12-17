import { body, param, query } from 'express-validator';

const HIDRAN_KONDISI = ['Aktif', 'Rusak', 'Perlu Verifikasi'];
const HIDRAN_AKSES = ['Umum', 'Kompleks/Privat', 'Perlu Cek'];
const HIDRAN_TIPE = ['pillar', 'underground', 'wall'];

const kecamatanRule = query('kecamatan')
  .optional()
  .isString()
  .trim()
  .isLength({ min: 1, max: 50 })
  .withMessage('kecamatan tidak valid');

const formatGeoJsonRule = query('format_geojson')
  .optional()
  .isBoolean()
  .withMessage('format_geojson harus true atau false')
  .toBoolean();

export const risikoKelurahanRules = [
  kecamatanRule,
  query('kategori')
    .optional()
    .isIn(['Tinggi', 'Sedang', 'Rendah'])
    .withMessage('kategori harus Tinggi, Sedang, atau Rendah'),
];

export const hotspotRules = [
  kecamatanRule,
  query('kelurahan')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('kelurahan tidak valid'),
  query('cluster_id')
    .optional()
    .isInt()
    .withMessage('cluster_id harus bilangan bulat')
    .toInt(),
  query('hanya_klaster_aktif')
    .optional()
    .isBoolean()
    .withMessage('hanya_klaster_aktif harus true atau false')
    .toBoolean(),
  query('hanya_blind_spot')
    .optional()
    .isBoolean()
    .withMessage('hanya_blind_spot harus true atau false')
    .toBoolean(),
];

export const posPemadamRules = [kecamatanRule];

export const hidranRules = [kecamatanRule];

export const hidranPresisiRules = [
  kecamatanRule,
  query('kondisi')
    .optional()
    .isIn(HIDRAN_KONDISI)
    .withMessage('kondisi harus Aktif, Rusak, atau Perlu Verifikasi'),
  query('kategori_akses')
    .optional()
    .isIn(HIDRAN_AKSES)
    .withMessage('kategori_akses tidak valid'),
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('search maksimal 100 karakter'),
  formatGeoJsonRule,
];

export const rekomendasiHidranRules = [
  kecamatanRule,
  query('top_n')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('top_n harus antara 1 dan 50')
    .toInt(),
  formatGeoJsonRule,
];

export const objekVitalRules = [
  kecamatanRule,
  query('kategori_objek')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 80 })
    .withMessage('kategori_objek maksimal 80 karakter'),
  formatGeoJsonRule,
];

export const createHidranRules = [
  body('kecamatan')
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('kecamatan wajib diisi'),
  body('kelurahan')
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('kelurahan wajib diisi'),
  body('nama_lokasi')
    .isString()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('nama_lokasi wajib diisi minimal 3 karakter'),
  body('alamat')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('alamat maksimal 500 karakter'),
  body('tipe_hidran')
    .optional()
    .isIn(HIDRAN_TIPE)
    .withMessage('tipe_hidran harus pillar, underground, atau wall'),
  body('kategori_akses')
    .optional()
    .isIn(['Umum', 'Kompleks/Privat'])
    .withMessage('kategori_akses harus Umum atau Kompleks/Privat'),
  body('kondisi')
    .optional()
    .isIn(HIDRAN_KONDISI)
    .withMessage('kondisi harus Aktif, Rusak, atau Perlu Verifikasi'),
  body('latitude')
    .isFloat({ min: -6.26, max: -6.07 })
    .withMessage('latitude harus berada di wilayah Jakarta Barat')
    .toFloat(),
  body('longitude')
    .isFloat({ min: 106.68, max: 106.84 })
    .withMessage('longitude harus berada di wilayah Jakarta Barat')
    .toFloat(),
  body('sumber_data')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 160 })
    .withMessage('sumber_data maksimal 160 karakter'),
];

export const createKejadianRules = [
  body('tanggal_kejadian')
    .optional()
    .isString()
    .trim()
    .matches(/^\d{4}-\d{2}-\d{2}$/)
    .withMessage('tanggal_kejadian harus berformat YYYY-MM-DD'),
  body('kecamatan')
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('kecamatan wajib diisi'),
  body('kelurahan')
    .isString()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('kelurahan wajib diisi'),
  body('alamat')
    .isString()
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage('alamat wajib diisi minimal 5 karakter'),
  body('penyebab_bencana')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('penyebab_bencana maksimal 100 karakter'),
  body('latitude')
    .isFloat({ min: -6.26, max: -6.07 })
    .withMessage('latitude harus berada di wilayah Jakarta Barat')
    .toFloat(),
  body('longitude')
    .isFloat({ min: 106.68, max: 106.84 })
    .withMessage('longitude harus berada di wilayah Jakarta Barat')
    .toFloat(),
  body('jumlah_nilai_kerugian')
    .optional()
    .isInt({ min: 0 })
    .withMessage('jumlah_nilai_kerugian harus bilangan bulat positif')
    .toInt(),
  body('rusak_rumah_tinggal')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_rumah_tinggal harus bilangan bulat positif')
    .toInt(),
  body('rusak_semi_permanen')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_semi_permanen harus bilangan bulat positif')
    .toInt(),
  body('rusak_gedung')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_gedung harus bilangan bulat positif')
    .toInt(),
  body('rusak_gudang')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_gudang harus bilangan bulat positif')
    .toInt(),
  body('rusak_kios_ruko')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_kios_ruko harus bilangan bulat positif')
    .toInt(),
  body('rusak_lainnya')
    .optional()
    .isInt({ min: 0 })
    .withMessage('rusak_lainnya harus bilangan bulat positif')
    .toInt(),
  body('jumlah_korban_meninggal')
    .optional()
    .isInt({ min: 0 })
    .withMessage('jumlah_korban_meninggal harus bilangan bulat positif')
    .toInt(),
  body('jumlah_korban_luka')
    .optional()
    .isInt({ min: 0 })
    .withMessage('jumlah_korban_luka harus bilangan bulat positif')
    .toInt(),
  body('jumlah_pengungsi')
    .optional()
    .isInt({ min: 0 })
    .withMessage('jumlah_pengungsi harus bilangan bulat positif')
    .toInt(),
  body('pelapor')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 160 })
    .withMessage('pelapor maksimal 160 karakter'),
];

export const updateHidranRules = [
  param('id_hidran')
    .isString()
    .trim()
    .matches(/^HDR-JB-\d{1,6}$/)
    .withMessage('id_hidran tidak valid'),
  body('kondisi')
    .optional()
    .isIn(HIDRAN_KONDISI)
    .withMessage('kondisi harus Aktif, Rusak, atau Perlu Verifikasi'),
  body('kategori_akses')
    .optional()
    .isIn(HIDRAN_AKSES)
    .withMessage('kategori_akses tidak valid'),
  body('nama_lokasi')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('nama_lokasi minimal 3 karakter'),
  body('alamat')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('alamat maksimal 500 karakter'),
  body().custom((value, { req }) => {
    const fields = ['kondisi', 'kategori_akses', 'nama_lokasi', 'alamat'];
    if (!fields.some((field) => req.body[field] !== undefined)) {
      throw new Error('Minimal satu field harus diisi.');
    }
    return true;
  }),
];

export const analisisJarakRules = [kecamatanRule];
