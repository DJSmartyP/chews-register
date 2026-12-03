import { validate } from './model.mjs';
import { ownerName, checkBackupOwner } from './owner.mjs';

const LEGACY_FORMAT = 'chews-register-encrypted-v1';
const FORMAT = 'chews-register-encrypted-v2';
const ITERATIONS = 600000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function encode(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function decode(value) {
  return Uint8Array.from(atob(value), letter => letter.charCodeAt(0));
}
export async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function createBackup(state, password, owner) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const content = encoder.encode(JSON.stringify({ owner: ownerName(owner), state: validate(state) }));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, content);
  return JSON.stringify({ format: FORMAT, salt: encode(salt), iv: encode(iv), data: encode(ciphertext) });
}
export async function restoreBackup(text, password, owner) {
  let json;
  let legacy;
  try {
    const { format, salt, iv, data } = JSON.parse(text);
    if (format !== FORMAT && format !== LEGACY_FORMAT) throw new Error();
    legacy = format === LEGACY_FORMAT;
    const key = await deriveKey(password, decode(salt));
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(iv) }, key, decode(data));
    json = JSON.parse(decoder.decode(plaintext));
  } catch {
    throw new Error('Could not unlock this backup. Check the password and file.');
  }
  if (legacy) return { state: validate(json), legacy };
  checkBackupOwner(json.owner, owner);
  return { state: validate(json.state), legacy };
}
