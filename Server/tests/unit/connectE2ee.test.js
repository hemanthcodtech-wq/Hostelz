import { describe, expect, it } from 'vitest';
import {
  E2EE_ALGORITHM,
  decryptDirectMessage,
  encryptDirectMessage,
  generateIdentityKeyPair,
} from '../../../client/src/utils/connectE2ee.js';

describe('connectE2ee Web Crypto (ECDH P-256 + HKDF-SHA-256 + AES-256-GCM)', () => {
  it('encrypts and decrypts messages for both sender and recipient including Telugu and Hindi', async () => {
    const alice = await generateIdentityKeyPair();
    const bob = await generateIdentityKeyPair();
    const convId = 'conv-test-001';
    const text = 'Hi Bob! నమస్కారం नमस्ते 🏠';

    const envelope1 = await encryptDirectMessage(
      text,
      alice.privateKeyJwk,
      alice.publicKeyJwk,
      bob.publicKeyJwk,
      convId
    );
    const envelope2 = await encryptDirectMessage(
      text,
      alice.privateKeyJwk,
      alice.publicKeyJwk,
      bob.publicKeyJwk,
      convId
    );

    expect(envelope1.encryption).toBe(E2EE_ALGORITHM);
    expect(envelope1.ciphertext).not.toContain('Bob');
    expect(envelope1.ciphertext).not.toBe(envelope2.ciphertext); // random IV per message
    expect(envelope1.iv).not.toBe(envelope2.iv);
    expect(envelope1.senderPublicKey.d).toBeUndefined();
    expect(envelope1.recipientPublicKey.d).toBeUndefined();

    const msgDoc = { ...envelope1, sender: 'alice-id' };
    const bobDec = await decryptDirectMessage(msgDoc, 'bob-id', bob.privateKeyJwk, convId);
    const aliceDec = await decryptDirectMessage(msgDoc, 'alice-id', alice.privateKeyJwk, convId);

    expect(bobDec).toEqual({ ok: true, text });
    expect(aliceDec).toEqual({ ok: true, text });
  });

  it('prevents a third party (Eve) and tampered ciphertexts from decrypting', async () => {
    const alice = await generateIdentityKeyPair();
    const bob = await generateIdentityKeyPair();
    const eve = await generateIdentityKeyPair();
    const convId = 'conv-test-002';

    const envelope = await encryptDirectMessage(
      'Private meeting at 6 PM',
      alice.privateKeyJwk,
      alice.publicKeyJwk,
      bob.publicKeyJwk,
      convId
    );
    const msgDoc = { ...envelope, sender: 'alice-id' };

    const eveDec = await decryptDirectMessage(msgDoc, 'eve-id', eve.privateKeyJwk, convId);
    expect(eveDec.ok).toBe(false);

    const tampered = { ...msgDoc, ciphertext: `${msgDoc.ciphertext.slice(0, -2)}AA` };
    const bobTampered = await decryptDirectMessage(tampered, 'bob-id', bob.privateKeyJwk, convId);
    expect(bobTampered.ok).toBe(false);

    const wrongConv = await decryptDirectMessage(msgDoc, 'bob-id', bob.privateKeyJwk, 'other-conv');
    expect(wrongConv.ok).toBe(false);
  });
});
