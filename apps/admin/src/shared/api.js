import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from './config';

const KEY = 'fastaa_token';
let token = null;
let onAuthFail = null;

export const setAuthFailHandler = (fn) => { onAuthFail = fn; };
export async function loadToken() { token = await AsyncStorage.getItem(KEY); return token; }
export async function setToken(t) {
  token = t || null;
  if (t) await AsyncStorage.setItem(KEY, t); else await AsyncStorage.removeItem(KEY);
}

/** api('POST', '/merchant/login', {..})  |  api('POST', path, formData, true) for uploads */
export async function api(method, path, body, isForm) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (isForm) payload = body;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 70000); // Render free tier can take ~50s to wake up
  try {
    const res = await fetch(API_URL + '/api' + path, { method, headers, body: payload, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token && !path.endsWith('/login')) { if (onAuthFail) onAuthFail(); }
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server slow hai. Thodi der baad dobara try karein.');
    if (/Network request failed|Failed to fetch/i.test(e.message)) throw new Error('Internet ya server se connect nahi ho paya.');
    throw e;
  } finally { clearTimeout(timer); }
}

/** Build multipart FormData. files = { fieldName: {uri} | null } */
export function toForm(fields, files = {}) {
  const fd = new FormData();
  Object.keys(fields).forEach((k) => { if (fields[k] !== undefined && fields[k] !== null) fd.append(k, String(fields[k])); });
  Object.keys(files).forEach((k) => {
    const f = files[k];
    if (f && f.uri) fd.append(k, { uri: f.uri, name: k + '.jpg', type: 'image/jpeg' });
  });
  return fd;
}
