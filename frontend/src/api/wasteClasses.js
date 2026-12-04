import { get } from './client.js';

export async function listWasteClasses() {
  const payload = await get('/waste-classes');
  return payload.data;
}
