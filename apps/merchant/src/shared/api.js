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

// XMLHttpRequest use karte hain: naye Expo (SDK 53+) ka global fetch React Native ke FormData file-upload ko support nahi karta
function xhr(method, url, headers, body, timeoutMs) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open(method, url);
    Object.keys(headers).forEach((k) => x.setRequestHeader(k, headers[k]));
    x.timeout = timeoutMs;
    x.onload = () => {
      let data = {};
      try { data = JSON.parse(x.responseText); } catch (e) {}
      resolve({ status: x.status, ok: x.status >= 200 && x.status < 300, data });
    };
    x.onerror = () => reject(new Error('Network request failed'));
    x.ontimeout = () => { const e = new Error('timeout'); e.name = 'AbortError'; reject(e); };
    x.send(body);
  });
}

/** api('POST', '/merchant/login', {..})  |  api('POST', path, formData, true) for uploads */
export async function api(method, path, body, isForm) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  let payload;
  if (isForm) payload = body; // FormData: Content-Type automatically set hota hai
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  try {
    // Render free tier can take ~50s to wake up, isliye 70 sec timeout
    const res = await xhr(method, API_URL + '/api' + path, headers, payload, 70000);
    if (res.status === 401 && token && !path.endsWith('/login')) { if (onAuthFail) onAuthFail(); }
    if (!res.ok) throw new Error(res.data.error || 'Something went wrong');
    return res.data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Server slow hai. Thodi der baad dobara try karein.');
    if (/Network request failed/i.test(e.message)) throw new Error('Internet ya server se connect nahi ho paya.');
    throw e;
  }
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