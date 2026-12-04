export function sendData(res, data, meta) {
  const payload = { data };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.json(payload);
}
