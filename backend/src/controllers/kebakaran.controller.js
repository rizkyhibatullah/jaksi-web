import * as kebakaranService from '../services/kebakaran.service.js';
import { bodyValue, queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';

function paramValue(req, field) {
  return req.validatedParams?.[field] ?? req.params[field];
}

function pointFeatureCollection(rows) {
  return {
    type: 'FeatureCollection',
    features: rows.map((row) => ({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [Number(row.longitude), Number(row.latitude)],
      },
      properties: row,
    })),
  };
}

export async function ringkasanEksekutif(req, res) {
  return sendData(res, await kebakaranService.getRingkasanEksekutif());
}

export async function risikoKelurahan(req, res) {
  const { rows, meta } = await kebakaranService.getRisikoKelurahan({
    kecamatan: queryValue(req, 'kecamatan'),
    kategori: queryValue(req, 'kategori'),
  });
  return sendData(res, rows, meta);
}

export async function hotspot(req, res) {
  const { rows, meta } = await kebakaranService.getHotspot({
    kecamatan: queryValue(req, 'kecamatan'),
    kelurahan: queryValue(req, 'kelurahan'),
    clusterId: queryValue(req, 'cluster_id'),
    hanyaKlasterAktif: queryValue(req, 'hanya_klaster_aktif', false),
    hanyaBlindSpot: queryValue(req, 'hanya_blind_spot', false),
  });
  return sendData(res, rows, meta);
}

export async function posPemadam(req, res) {
  const { rows, meta } = await kebakaranService.getPosPemadam({
    kecamatan: queryValue(req, 'kecamatan'),
  });
  return sendData(res, rows, meta);
}

export async function hidran(req, res) {
  const { rows, meta } = await kebakaranService.getHidran({
    kecamatan: queryValue(req, 'kecamatan'),
  });
  return sendData(res, rows, meta);
}

export async function hidranPresisi(req, res) {
  const { rows, meta } = await kebakaranService.getHidranPresisi({
    kecamatan: queryValue(req, 'kecamatan'),
    kondisi: queryValue(req, 'kondisi'),
    kategoriAkses: queryValue(req, 'kategori_akses'),
    search: queryValue(req, 'search'),
  });
  if (queryValue(req, 'format_geojson', false) === true) {
    return sendData(res, pointFeatureCollection(rows), meta);
  }
  return sendData(res, rows, meta);
}

export async function rekomendasiHidran(req, res) {
  const { rows, meta } = await kebakaranService.getRekomendasiHidran({
    kecamatan: queryValue(req, 'kecamatan'),
    topN: queryValue(req, 'top_n', 20),
  });
  if (queryValue(req, 'format_geojson', false) === true) {
    return sendData(res, pointFeatureCollection(rows), meta);
  }
  return sendData(res, rows, meta);
}

export async function objekVital(req, res) {
  const { rows, meta } = await kebakaranService.getObjekVital({
    kecamatan: queryValue(req, 'kecamatan'),
    kategoriObjek: queryValue(req, 'kategori_objek'),
  });
  if (queryValue(req, 'format_geojson', false) === true) {
    return sendData(res, pointFeatureCollection(rows), meta);
  }
  return sendData(res, rows, meta);
}

export async function statistikGrafik(req, res) {
  return sendData(res, await kebakaranService.getStatistikGrafik());
}

export async function createHidranPresisi(req, res) {
  const created = await kebakaranService.createHidranPresisi(
    req.user,
    {
      kecamatan: bodyValue(req, 'kecamatan'),
      kelurahan: bodyValue(req, 'kelurahan'),
      namaLokasi: bodyValue(req, 'nama_lokasi'),
      alamat: bodyValue(req, 'alamat'),
      tipeHidran: bodyValue(req, 'tipe_hidran'),
      kategoriAkses: bodyValue(req, 'kategori_akses'),
      kondisi: bodyValue(req, 'kondisi'),
      latitude: bodyValue(req, 'latitude'),
      longitude: bodyValue(req, 'longitude'),
      sumberData: bodyValue(req, 'sumber_data'),
    },
    { ip: req.ip, userAgent: req.get('user-agent') },
  );
  res.status(201);
  return sendData(res, created);
}

export async function updateHidranPresisi(req, res) {
  const updated = await kebakaranService.updateHidranPresisi(
    req.user,
    paramValue(req, 'id_hidran'),
    {
      kondisi: bodyValue(req, 'kondisi'),
      kategoriAkses: bodyValue(req, 'kategori_akses'),
      namaLokasi: bodyValue(req, 'nama_lokasi'),
      alamat: bodyValue(req, 'alamat'),
    },
    { ip: req.ip, userAgent: req.get('user-agent') },
  );
  return sendData(res, updated);
}

export async function analisisJarak(req, res) {
  const { rows, meta } = await kebakaranService.getAnalisisJarak({
    kecamatan: queryValue(req, 'kecamatan'),
  });
  return sendData(res, rows, meta);
}
