export const E2EE_ALGORITHM = 'ECDH-P256-AES-256-GCM';
export const GROUP_E2EE_ALGORITHM = 'GROUP-AES-256-GCM';

function getSubtle() {
  return globalThis.crypto?.subtle || null;
}

export function isWebCryptoAvailable() {
  return Boolean(getSubtle() && typeof globalThis.crypto?.getRandomValues === 'function');
}

function bytesToBase64(bytes) {
  let binary = '';
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return globalThis.btoa(binary);
}

function base64ToBytes(b64) {
  const binary = globalThis.atob(String(b64 || ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toPublicOnlyJwk(jwk) {
  return {
    kty: 'EC',
    crv: 'P-256',
    x: jwk.x,
    y: jwk.y,
    ext: true,
  };
}

export async function generateIdentityKeyPair() {
  const subtle = getSubtle();
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable in this browser');
  }
  const keyPair = await subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );
  const publicKeyJwk = toPublicOnlyJwk(await subtle.exportKey('jwk', keyPair.publicKey));
  const privateKeyJwk = await subtle.exportKey('jwk', keyPair.privateKey);
  return { publicKeyJwk, privateKeyJwk };
}

export async function getOrCreateLocalKeyPair(userId) {
  const storageKey = `hz_connect_e2ee_keypair_${userId}`;
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      const raw = globalThis.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.publicKeyJwk?.x && parsed?.privateKeyJwk?.d) {
          return parsed;
        }
      }
    }
  } catch {
    // Regenerate cleanly if storage is corrupted
  }
  const pair = await generateIdentityKeyPair();
  try {
    if (typeof globalThis.localStorage !== 'undefined') {
      globalThis.localStorage.setItem(storageKey, JSON.stringify(pair));
    }
  } catch {
    // Keep working in memory if storage is blocked
  }
  return pair;
}

export async function deriveSharedAesKey(privateKeyJwk, peerPublicKeyJwk, contextInfo = 'connect-direct') {
  const subtle = getSubtle();
  if (!subtle) {
    throw new Error('Web Crypto API is unavailable');
  }
  const privateKey = await subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits']
  );
  const peerPublicKey = await subtle.importKey(
    'jwk',
    toPublicOnlyJwk(peerPublicKeyJwk),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const sharedBits = await subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    privateKey,
    256
  );
  const hkdfKey = await subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  const enc = new TextEncoder();
  return subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(32),
      info: enc.encode(`hostelzzz-connect:${contextInfo}`),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptDirectMessage(
  plaintext,
  myPrivateKeyJwk,
  myPublicKeyJwk,
  peerPublicKeyJwk,
  conversationId
) {
  const subtle = getSubtle();
  if (!subtle) throw new Error('Web Crypto API is unavailable');
  const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPublicKeyJwk, String(conversationId));
  const ivBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(ivBytes);
  const encoded = new TextEncoder().encode(String(plaintext));
  const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, aesKey, encoded);
  return {
    encryption: E2EE_ALGORITHM,
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(ivBytes),
    senderPublicKey: toPublicOnlyJwk(myPublicKeyJwk),
    recipientPublicKey: toPublicOnlyJwk(peerPublicKeyJwk),
    keyVersion: 1,
  };
}

export async function decryptDirectMessage(msg, myUserId, myPrivateKeyJwk, conversationId) {
  try {
    const subtle = getSubtle();
    if (!subtle || !myPrivateKeyJwk || !msg?.ciphertext || !msg?.iv) {
      return { ok: false, text: 'Encrypted on another device — unable to decrypt here' };
    }
    const senderId = String(msg.sender?._id || msg.sender || '');
    const isMine = senderId === String(myUserId);
    const peerPub = isMine ? msg.recipientPublicKey : msg.senderPublicKey;
    if (!peerPub?.x || !peerPub?.y) {
      return { ok: false, text: 'Encrypted on another device — unable to decrypt here' };
    }
    const aesKey = await deriveSharedAesKey(myPrivateKeyJwk, peerPub, String(conversationId));
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(msg.iv) },
      aesKey,
      base64ToBytes(msg.ciphertext)
    );
    return { ok: true, text: new TextDecoder().decode(plainBuffer) };
  } catch {
    return { ok: false, text: 'Encrypted on another device — unable to decrypt here' };
  }
}

export async function generateGroupSymmetricKey() {
  const subtle = getSubtle();
  if (!subtle) throw new Error('Web Crypto API is unavailable');
  const rawKeyBytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(rawKeyBytes);
  const cryptoKey = await subtle.importKey(
    'raw',
    rawKeyBytes,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  return { rawKeyBytes, cryptoKey };
}

export async function wrapGroupKeyForMember(
  rawKeyBytes,
  myPrivateKeyJwk,
  myPublicKeyJwk,
  memberPublicKeyJwk,
  groupContext = 'group-key-wrap-v1'
) {
  const subtle = getSubtle();
  if (!subtle) throw new Error('Web Crypto API is unavailable');
  const wrapKey = await deriveSharedAesKey(myPrivateKeyJwk, memberPublicKeyJwk, groupContext);
  const ivBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(ivBytes);
  const wrappedBuf = await subtle.encrypt({ name: 'AES-GCM', iv: ivBytes }, wrapKey, rawKeyBytes);
  return {
    wrappedKey: bytesToBase64(new Uint8Array(wrappedBuf)),
    iv: bytesToBase64(ivBytes),
    wrappedByPublicKey: toPublicOnlyJwk(myPublicKeyJwk),
  };
}

export async function unwrapGroupKey(
  bundle,
  myPrivateKeyJwk,
  groupContext = 'group-key-wrap-v1'
) {
  const subtle = getSubtle();
  if (!subtle) throw new Error('Web Crypto API is unavailable');
  const wrapKey = await deriveSharedAesKey(
    myPrivateKeyJwk,
    bundle.wrappedByPublicKey,
    groupContext
  );
  const rawBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBytes(bundle.iv) },
    wrapKey,
    base64ToBytes(bundle.wrappedKey)
  );
  return subtle.importKey(
    'raw',
    rawBuf,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptGroupMessage(
  plaintext,
  groupCryptoKey,
  myPublicKeyJwk,
  keyVersion = 1
) {
  const subtle = getSubtle();
  if (!subtle) throw new Error('Web Crypto API is unavailable');
  const ivBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(ivBytes);
  const encoded = new TextEncoder().encode(String(plaintext));
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: ivBytes },
    groupCryptoKey,
    encoded
  );
  return {
    encryption: GROUP_E2EE_ALGORITHM,
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
    iv: bytesToBase64(ivBytes),
    senderPublicKey: toPublicOnlyJwk(myPublicKeyJwk),
    keyVersion: Number(keyVersion || 1),
  };
}

export async function decryptGroupMessage(msg, groupCryptoKey) {
  try {
    const subtle = getSubtle();
    if (!subtle || !groupCryptoKey || !msg?.ciphertext || !msg?.iv) {
      return { ok: false, text: 'Encrypted group message — unable to decrypt on this device' };
    }
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(msg.iv) },
      groupCryptoKey,
      base64ToBytes(msg.ciphertext)
    );
    return { ok: true, text: new TextDecoder().decode(plainBuffer) };
  } catch {
    return { ok: false, text: 'Encrypted group message — unable to decrypt on this device' };
  }
}
