const OWNER_KEY = 'chews-register-owner';

export function ownerName(value) {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim().replace(/\s+/gu, ' ') : '';
  if (!name || name.length > 50 || !/\p{L}/u.test(name) || /[\p{Cc}\p{Cf}]/u.test(name)) {
    throw new Error('Enter a name of up to 50 characters.');
  }
  return name;
}

export function loadOwner(storage) {
  const saved = storage.getItem(OWNER_KEY);
  return saved === null ? '' : ownerName(saved);
}

export function setOwner(storage, name) {
  const existing = loadOwner(storage);
  if (existing) return existing;
  const owner = ownerName(name);
  storage.setItem(OWNER_KEY, owner);
  return owner;
}

export function backupFilename(owner, now = new Date()) {
  const slug = ownerName(owner).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  const time = now.toISOString().slice(0, 19).replace(/:/g, '');
  return `chews-register-${slug}-${time}Z-${crypto.randomUUID().slice(0, 8)}.chewsbackup`;
}

export function checkBackupOwner(backupOwner, localOwner) {
  if (ownerName(backupOwner).toLowerCase() !== ownerName(localOwner).toLowerCase()) {
    throw new Error(`This backup belongs to ${backupOwner}. This register is set up for ${localOwner}.`);
  }
}
