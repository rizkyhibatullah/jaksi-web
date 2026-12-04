const TYPE_LABELS = {
  BSU: 'Bank Sampah Unit',
  BSI: 'Bank Sampah Induk',
  TPS3R: 'TPS3R',
};

export function facilityTypeLabel(type) {
  return TYPE_LABELS[type] ?? type ?? '-';
}

export function formatDistance(meters) {
  if (meters === null || meters === undefined) {
    return '-';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatConfidence(value) {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatPrice(value) {
  if (value === null || value === undefined) {
    return 'Tidak tersedia';
  }
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatNumber(value) {
  if (value === null || value === undefined) {
    return '-';
  }
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '-';
  }
  return `${(Number(value) * 100).toFixed(1)}%`;
}

export function riskCategoryTone(category) {
  if (category === 'Tinggi') {
    return 'danger';
  }
  if (category === 'Sedang') {
    return 'warn';
  }
  return 'eco';
}

export function fireCoordinateStatusLabel(status) {
  const labels = {
    approx_centroid: 'Koordinat perkiraan (centroid kelurahan)',
    missing: 'Koordinat belum tersedia',
  };
  return labels[status] ?? status ?? '-';
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return entities[character];
  });
}

export function categoryTone(category) {
  switch (category) {
    case 'Organik':
      return 'eco';
    case 'Residu':
    case 'Residu/penanganan khusus':
      return 'danger';
    case 'Limbah elektronik/B3 khusus':
      return 'warn';
    case 'Daur ulang bersyarat':
      return 'info';
    default:
      return 'brand';
  }
}

export function mappingStatusLabel(status) {
  const labels = {
    verified: 'Terverifikasi',
    conditional: 'Bersyarat',
    unmapped: 'Belum dipetakan',
  };
  return labels[status] ?? status ?? '-';
}

export function categoryBadgeClass(category) {
  const tone = categoryTone(category);
  return tone === 'brand' ? '' : `badge-${tone}`;
}

export function mappingBadgeClass(status) {
  if (status === 'verified') {
    return 'badge-eco';
  }
  if (status === 'conditional') {
    return 'badge-warn';
  }
  return 'badge-muted';
}

export function verificationStatusLabel(status) {
  const labels = {
    verified: 'Terverifikasi',
    unverified: 'Belum terverifikasi',
    unverified_conflict: 'Belum terverifikasi (konflik)',
    unverified_unit: 'Belum terverifikasi (satuan)',
    unknown: 'Belum terverifikasi',
  };
  return labels[status] ?? status ?? '-';
}

export function verificationSummary({
  materialCount = 0,
  verifiedMaterialCount = 0,
  priceCount = 0,
  verifiedPriceCount = 0,
} = {}) {
  const total = materialCount + priceCount;
  const verified = verifiedMaterialCount + verifiedPriceCount;
  const summary = {
    materialCount,
    verifiedMaterialCount,
    priceCount,
    verifiedPriceCount,
    total,
    verified,
  };

  if (total === 0) {
    return { ...summary, label: 'Belum ada data', tone: 'muted' };
  }
  if (verified === total) {
    return { ...summary, label: 'Data terverifikasi', tone: 'eco' };
  }
  if (verified > 0) {
    return { ...summary, label: 'Data terverifikasi sebagian', tone: 'warn' };
  }
  return { ...summary, label: 'Data belum terverifikasi', tone: 'muted' };
}

export function facilityVerificationSummary(facility) {
  return verificationSummary({
    materialCount: Number(facility.material_count ?? 0),
    verifiedMaterialCount: Number(facility.verified_material_count ?? 0),
    priceCount: Number(facility.price_count ?? 0),
    verifiedPriceCount: Number(facility.verified_price_count ?? 0),
  });
}

export function acceptanceStatusLabel(status) {
  const labels = {
    accepted: 'Diterima',
    rejected: 'Tidak diterima',
    unknown: 'Belum tersedia',
  };
  return labels[status] ?? status ?? '-';
}

export function materialAcceptanceLabel(material) {
  if (material.acceptance_status === 'rejected') {
    return 'Tidak diterima';
  }
  if (material.acceptance_status === 'accepted') {
    return material.verification_status === 'verified' ? 'Terverifikasi' : 'Diterima, belum diverifikasi';
  }
  return 'Belum terverifikasi';
}

export function materialAcceptanceBadgeClass(material) {
  if (material.acceptance_status === 'rejected') {
    return 'badge-danger';
  }
  if (material.acceptance_status === 'accepted' && material.verification_status === 'verified') {
    return 'badge-eco';
  }
  if (material.acceptance_status === 'accepted') {
    return 'badge-warn';
  }
  return 'badge-muted';
}

export function coordinateStatusLabel(status) {
  const labels = {
    inside_boundary: 'Dalam batas administrasi',
    outside_boundary: 'Di luar batas administrasi',
    missing: 'Tanpa koordinat',
  };
  return labels[status] ?? status ?? '-';
}

export function priceDataStatusLabel(status) {
  const labels = {
    available: 'Harga tersedia',
    unavailable: 'Harga belum tersedia',
  };
  return labels[status] ?? status ?? '-';
}


export function estimationStatusLabel(status) {
  const labels = {
    price_unavailable: 'Harga belum tersedia',
    price_selection_required: 'Pilih harga referensi',
    price_conflict: 'Harga perlu diselesaikan',
    price_unverified: 'Harga belum terverifikasi',
    unit_unverified: 'Satuan belum terverifikasi',
    unit_mismatch: 'Satuan bukan satuan berat',
    computed: 'Nilai dihitung',
  };
  return labels[status] ?? status ?? '-';
}

export function estimationStatusTone(status) {
  if (status === 'computed') {
    return 'eco';
  }
  if (status === 'price_selection_required' || status === 'price_conflict' || status === 'price_unverified') {
    return 'warn';
  }
  return 'muted';
}

export function formatDate(value) {
  if (!value) {
    return '-';
  }
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleDateString('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta',
  });
}

export function formatMonth(value) {
  if (!value) {
    return '-';
  }
  const [year, month] = String(value).split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, 1);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString('id-ID', {
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

