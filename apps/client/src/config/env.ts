import { resolveApiUrl } from './apiUrl';

// Expo вбудовує EXPO_PUBLIC_* у бандл під час збірки, але лише при прямому
// зверненні `process.env.EXPO_PUBLIC_…` — не деструктуризувати.
export const API_URL = resolveApiUrl(process.env.EXPO_PUBLIC_API_URL);
