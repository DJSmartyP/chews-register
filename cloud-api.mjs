import { firebaseConfig } from './firebase-config.mjs';

const authRoot = 'https://identitytoolkit.googleapis.com/v1/';
const dbRoot = `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
const dbUrl = 'https://firestore.googleapis.com/v1/' + dbRoot;
const chunkSize = 700000;
const maxChunks = 12;

async function request(url, { body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = body instanceof URLSearchParams ? 'application/x-www-form-urlencoded' : 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  let response;
  try {
    response = await fetch(url, {
      method: body ? 'POST' : 'GET', headers,
      body: body instanceof URLSearchParams ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(20000), cache: 'no-store'
    });
  } catch {
    throw new Error('Could not reach cloud backup. Your register is saved on this device.');
  }
  const result = await response.json();
  if (response.ok) return result;
  const error = new Error('Cloud backup could not complete. Try again.');
  error.code = result.error?.status || result.error?.message;
  if (response.status === 404) error.code = 'NOT_FOUND';
  if (['EMAIL_EXISTS', 'INVALID_LOGIN_CREDENTIALS', 'INVALID_PASSWORD', 'EMAIL_NOT_FOUND'].includes(result.error?.message)) {
    error.message = result.error.message === 'EMAIL_EXISTS' ? 'An account already uses this email. Choose Sign in.' : 'Check your email address and password.';
  }
  if (response.status === 429) error.message = 'Cloud backup is temporarily limited. Try later.';
  throw error;
}
function auth(method, body) {
  return request(authRoot + method + '?key=' + firebaseConfig.apiKey, { body });
}
function session({ localId, idToken, refreshToken, expiresIn, email }) {
  return { uid: localId, token: idToken, refreshToken, email, expires: Date.now() + Number(expiresIn) * 1000 };
}
export async function authenticate(email, password, create) {
  const result = await auth(create ? 'accounts:signUp' : 'accounts:signInWithPassword', {
    email, password, returnSecureToken: true
  });
  if (create) {
    await auth('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: result.idToken });
    return null;
  }
  const account = (await auth('accounts:lookup', { idToken: result.idToken })).users[0];
  if (!account.emailVerified) {
    throw new Error('Verify your email using the link from Firebase, then sign in again.');
  }
  return session(result);
}
export async function refreshSession(current) {
  if (current.expires > Date.now() + 60000) return current;
  const renewed = await request('https://securetoken.googleapis.com/v1/token?key=' + firebaseConfig.apiKey, {
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: current.refreshToken })
  });
  if (renewed.user_id !== current.uid) throw new Error('Sign in again to use cloud backup.');
  return session({
    localId: renewed.user_id, idToken: renewed.id_token, refreshToken: renewed.refresh_token,
    expiresIn: renewed.expires_in, email: current.email
  });
}
function location(uid) { return '/registerBackups/' + uid; }

export async function latestBackup(account) {
  try {
    const doc = await request(dbUrl + location(account.uid), { token: account.token });
    const count = Number(doc.fields?.count?.integerValue);
    const generation = doc.fields?.generation?.stringValue;
    if (!Number.isInteger(count) || count < 1 || count > maxChunks ||
        !/^[a-f\d-]{36}$/.test(generation || '') || !Number.isFinite(Date.parse(doc.updateTime))) {
      throw new Error('The latest cloud backup could not be read.');
    }
    return { count, generation, savedAt: doc.updateTime };
  } catch (error) {
    if (error.code === 'NOT_FOUND') return null;
    throw error;
  }
}
export async function readBackup(account, latest) {
  const parts = await Promise.all(Array.from({ length: latest.count }, (_, index) =>
    request(dbUrl + location(account.uid) + '/chunks/' + index, { token: account.token })));
  if (parts.some(doc => doc.fields?.generation?.stringValue !== latest.generation ||
      typeof doc.fields?.payload?.stringValue !== 'string')) {
    throw new Error('The cloud backup changed. Check the latest backup again.');
  }
  return parts.map(doc => doc.fields.payload.stringValue).join('');
}
export async function writeBackup(account, content, previous) {
  const count = Math.ceil(content.length / chunkSize);
  if (count < 1 || count > maxChunks) throw new Error('This register is too large for cloud backup. Save a backup to this device.');
  const generation = crypto.randomUUID();
  const root = dbRoot + location(account.uid);
  const writes = [{
    update: { name: root, fields: { count: { integerValue: String(count) }, generation: { stringValue: generation } } },
    currentDocument: previous ? { updateTime: previous.savedAt } : { exists: false }
  }];
  for (let index = 0; index < count; index++) {
    writes.push({ update: { name: root + '/chunks/' + index, fields: {
      generation: { stringValue: generation },
      payload: { stringValue: content.slice(index * chunkSize, (index + 1) * chunkSize) }
    } } });
  }
  for (let index = count; index < (previous?.count || 0); index++) writes.push({ delete: root + '/chunks/' + index });
  const result = await request(dbUrl + ':commit', { token: account.token, body: { writes } });
  return { count, generation, savedAt: result.writeResults[0].updateTime };
}
