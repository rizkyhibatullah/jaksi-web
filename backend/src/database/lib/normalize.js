const DISTRICT_ALIASES = new Map([
  ['TAMANSARI', 'Taman Sari'],
  ['TAMAN SARI', 'Taman Sari'],
  ['KALI DERES', 'Kalideres'],
]);

function toTitleCase(value) {
  return value
    .toLowerCase()
    .split(' ')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : word))
    .join(' ');
}

function cleanText(value) {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeDistrict(value) {
  const cleaned = cleanText(value);
  if (cleaned === null) {
    return null;
  }
  const key = cleaned.toUpperCase();
  return DISTRICT_ALIASES.get(key) ?? toTitleCase(key);
}

export function normalizeSubdistrict(value) {
  const cleaned = cleanText(value);
  return cleaned === null ? null : toTitleCase(cleaned);
}
