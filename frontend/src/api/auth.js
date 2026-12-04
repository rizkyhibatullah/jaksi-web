import { get, patch, post } from './client.js';

export async function login(identifier, password) {
  const payload = await post('/auth/login', { identifier, password });
  return payload.data;
}

export async function register(body) {
  const payload = await post('/auth/register', body);
  return payload.data;
}

export async function logout() {
  await post('/auth/logout');
}

export async function getCurrentUser() {
  const payload = await get('/auth/me');
  return payload.data;
}

export async function changePassword(currentPassword, newPassword) {
  const payload = await post('/auth/change-password', {
    current_password: currentPassword,
    new_password: newPassword,
  });
  return payload.data;
}

export async function updateProfile(body) {
  const payload = await patch('/auth/me', body);
  return payload.data;
}
