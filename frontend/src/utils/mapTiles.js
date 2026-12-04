const DEFAULT_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const TILE_URL = import.meta.env.VITE_TILE_URL?.trim() || DEFAULT_TILE_URL;
export const TILE_ATTRIBUTION =
  import.meta.env.VITE_TILE_ATTRIBUTION?.trim() || DEFAULT_TILE_ATTRIBUTION;
export const TILE_MAX_ZOOM = 19;
