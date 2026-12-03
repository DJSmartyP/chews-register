import { authenticate, latestBackup, readBackup, refreshSession, writeBackup } from './cloud-api.mjs';
import { deriveKey } from './backup.mjs';
import { validate } from './model.mjs';
import { checkBackupOwner, ownerName } from './owner.mjs';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const format = 'chews-cloud-backup-v1';
const database = () => new Promise((resolve, reject) => {
  const opening = indexedDB.open('chews-cloud-backup', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('settings');
  opening.onsuccess = () => resolve(opening.result);
  opening.onerror = () => reject(opening.error);
});
async function deviceAccount(value) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('settings', value === undefined ? 'readonly' : 'readwrite');
      const store = tx.objectStore('settings');
      const request = value === undefined ? store.get('profile') : value ? store.put(value, 'profile') : store.delete('profile');
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () => reject(tx.error || request.error);
    });
  } finally {
    db.close();
  }
}
function base64(bytes) {
  let text = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) text += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(text);
}
function unbase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}
function fingerprint(content) {
  return crypto.subtle.digest('SHA-256', content).then(bytes => base64(new Uint8Array(bytes)));
}
async function seal(key, content) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, content);
  return JSON.stringify({ format, iv: base64(iv), data: base64(new Uint8Array(encrypted)) });
}
async function unseal(key, content) {
  let value;
  try {
    const backup = JSON.parse(content);
    if (backup.format !== format) throw new Error();
    const opened = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unbase64(backup.iv) }, key, unbase64(backup.data));
    value = JSON.parse(decoder.decode(opened));
  } catch {
    throw new Error('This backup needs the password that was used when it was saved.');
  }
  return { owner: ownerName(value.owner), state: validate(value.state) };
}

export class CloudBackup {
  profile = null;
  working = false;
  message = '';
  pending = false;
  manualPending = false;
  timer;

  constructor({ read, apply, notify }) {
    this.read = read;
    this.apply = apply;
    this.notify = notify;
  }
  async init() {
    try {
      this.profile = await deviceAccount();
      if (this.profile && !this.profile.offer) {
        const local = this.read({ recovering: true });
        if ((!local.owner || !local.state) && this.profile.latest) {
          this.profile.offer = this.profile.latest;
          await deviceAccount(this.profile);
        } else if (local.owner && local.state) {
          this.pending = this.profile.hash !== await fingerprint(this.snapshot());
          this.queue(2500, false);
        }
      }
    } catch {
      this.message = 'Cloud backup storage is unavailable in this browser.';
    }
    this.notify();
  }
  queue(delay = 2500, changed = true) {
    if (!this.profile || this.profile.offer) return;
    if (changed) this.pending = true;
    this.notify();
    clearTimeout(this.timer);
    if (navigator.onLine) this.timer = setTimeout(() => { void this.upload(); }, delay);
  }
  snapshot() {
    const { owner, state } = this.read();
    return encoder.encode(JSON.stringify({ owner: ownerName(owner), state: validate(state) }));
  }
  async account() {
    const fresh = await refreshSession(this.profile.account);
    if (fresh !== this.profile.account) {
      this.profile.account = fresh;
      await deviceAccount(this.profile);
    }
    return fresh;
  }
  async connect(email, password) {
    const account = await authenticate(email, password, false);
    const salt = encoder.encode(`CHeWs cloud encryption v1:${account.uid}`);
    const key = await deriveKey(password, salt);
    const previous = this.profile?.account.uid === account.uid ? this.profile : null;
    const latest = await latestBackup(account);
    if (!latest && !this.read().owner) throw new Error('Start your register and enter your name before enabling cloud backup.');
    const offer = latest && latest.savedAt !== previous?.latest?.savedAt ? latest : previous?.offer || null;
    const profile = { account, key, latest, offer, hash: previous?.hash || '' };
    await deviceAccount(profile);
    this.profile = profile;
    this.pending = !offer;
    this.message = offer ? 'A saved register is available to restore.' : 'Cloud backup is enabled.';
    this.queue();
  }
  async create(email, password, name, confirmed) {
    ownerName(name);
    await authenticate(email, password, true);
    this.message = 'Check your email for the verification link, then sign in.';
    confirmed();
  }
  async restore() {
    if (!this.profile?.offer && !this.profile?.latest) return;
    const before = this.read({ recovering: true });
    const account = await this.account();
    const latest = await latestBackup(account);
    if (!latest) throw new Error('There is no saved cloud backup.');
    const data = await unseal(this.profile.key, await readBackup(account, latest));
    if (before.owner) checkBackupOwner(data.owner, before.owner);
    const hash = await fingerprint(encoder.encode(JSON.stringify(data)));
    if (JSON.stringify(before) !== JSON.stringify(this.read({ recovering: true }))) {
      throw new Error('The register changed while downloading. Try restoring again.');
    }
    this.apply(data);
    Object.assign(this.profile, { hash, latest, offer: null });
    await deviceAccount(this.profile);
    this.pending = false;
    this.message = 'Latest cloud backup restored to this device.';
  }
  async disconnect() {
    await deviceAccount(null);
    clearTimeout(this.timer);
    this.profile = null;
    this.pending = false;
    this.manualPending = false;
    this.message = 'Cloud backup signed out on this device.';
  }
  async upload(manual = false) {
    if (!this.profile || this.profile.offer || this.working) return;
    if (manual) this.manualPending = true;
    if (!navigator.onLine) {
      this.pending = true;
      if (manual) this.message = 'Offline. The app will try again when it reconnects.';
      this.notify();
      return;
    }
    this.working = true;
    this.notify();
    try {
      const snapshot = this.snapshot();
      const hash = await fingerprint(snapshot);
      if (this.manualPending || hash !== this.profile.hash) {
        const account = await this.account();
        const encrypted = await seal(this.profile.key, snapshot);
        const latest = await writeBackup(account, encrypted, this.profile.latest);
        Object.assign(this.profile, { hash, latest });
        await deviceAccount(this.profile);
        this.manualPending = false;
        this.message = 'Cloud backup saved.';
      }
      this.pending = hash !== await fingerprint(this.snapshot());
      if (this.pending) this.queue();
    } catch (error) {
      this.message = error.message;
      this.pending = true;
      if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(error.code)) {
        try {
          const latest = await latestBackup(await this.account());
          if (!latest) throw new Error('Could not locate a newer cloud backup.');
          this.profile.offer = latest;
          await deviceAccount(this.profile);
          this.pending = false;
          this.message = 'A newer backup is available. Restore it before uploading from this device.';
        } catch {
          this.message = 'The cloud copy may have changed. Sign in again before retrying.';
        }
      } else {
        this.queue(60000);
      }
    } finally {
      this.working = false;
      this.notify();
    }
  }
}
