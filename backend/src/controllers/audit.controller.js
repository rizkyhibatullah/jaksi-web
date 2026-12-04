import { queryValue } from '../middlewares/validate.js';
import { sendData } from '../utils/response.js';
import { rowsToCsv } from '../utils/csv.js';
import { formatReportDate } from '../utils/reportFormat.js';
import * as auditRepository from '../repositories/audit.repository.js';

function detailText(details) {
  if (details === null || details === undefined) {
    return '';
  }
  return typeof details === 'string' ? details : JSON.stringify(details);
}

function filterParams(req) {
  return {
    action: queryValue(req, 'action'),
    entityType: queryValue(req, 'entity_type'),
    dateFrom: queryValue(req, 'date_from'),
    dateTo: queryValue(req, 'date_to'),
  };
}

export async function list(req, res) {
  const page = Math.max(1, Number(queryValue(req, 'page', 1)) || 1);
  const limit = Math.min(100, Math.max(1, Number(queryValue(req, 'limit', 20)) || 20));
  const { total, rows } = await auditRepository.findMany({
    limit,
    offset: (page - 1) * limit,
    ...filterParams(req),
  });
  return sendData(res, rows, { page, limit, total });
}

export async function exportCsv(req, res) {
  const filters = filterParams(req);
  const rows = await auditRepository.findAll(filters);
  const suffix = `${filters.dateFrom ?? 'awal'}-${filters.dateTo ?? 'akhir'}`;

  const csv = rowsToCsv(
    [
      { key: 'waktu', label: 'Waktu' },
      { key: 'pelaku', label: 'Pelaku' },
      { key: 'aksi', label: 'Aksi' },
      { key: 'tipe_entitas', label: 'Tipe Entitas' },
      { key: 'id_entitas', label: 'ID Entitas' },
      { key: 'detail', label: 'Detail' },
      { key: 'ip', label: 'IP' },
      { key: 'user_agent', label: 'User Agent' },
    ],
    rows.map((row) => ({
      waktu: formatReportDate(row.created_at),
      pelaku: row.actor_name ?? '-',
      aksi: row.action,
      tipe_entitas: row.entity_type,
      id_entitas: row.entity_id,
      detail: detailText(row.details),
      ip: row.ip,
      user_agent: row.user_agent,
    })),
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="audit-log-${suffix}.csv"`);
  return res.send(csv);
}
