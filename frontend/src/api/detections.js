import { get, post, postForm } from './client.js';

export async function createDetection(file) {
  const formData = new FormData();
  formData.append('image', file);
  const payload = await postForm('/detections', formData);
  return payload.data;
}

export async function getDetection(id) {
  const payload = await get(`/detections/${id}`);
  return payload.data;
}

export async function estimateDetection(detectionId, items) {
  const payload = await post(`/detections/${detectionId}/estimations`, { items });
  return payload.data;
}
