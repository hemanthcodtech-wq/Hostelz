import { describe, expect, it } from 'vitest';
import {
  E2EE_ALGORITHM,
  GROUP_E2EE_ALGORITHM,
  decryptDirectMessage,
  decryptGroupMessage,
  encryptDirectMessage,
  encryptGroupMessage,
  generateGroupSymmetricKey,
  generateIdentityKeyPair,
  unwrapGroupKey,
  wrapGroupKeyForMember,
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

  it('wraps group keys per member and locks out a removed member after key rotation', async () => {
    const alice = await generateIdentityKeyPair();
    const bob = await generateIdentityKeyPair();
    const charlie = await generateIdentityKeyPair();

    // v1 group key shared with Alice, Bob, Charlie
    const v1 = await generateGroupSymmetricKey();
    const bobV1Bundle = await wrapGroupKeyForMember(v1.rawKeyBytes, alice.privateKeyJwk, alice.publicKeyJwk, bob.publicKeyJwk);
    const charlieV1Bundle = await wrapGroupKeyForMember(v1.rawKeyBytes, alice.privateKeyJwk, alice.publicKeyJwk, charlie.publicKeyJwk);

    const bobV1Key = await unwrapGroupKey(bobV1Bundle, bob.privateKeyJwk);
    const charlieV1Key = await unwrapGroupKey(charlieV1Bundle, charlie.privateKeyJwk);

    const msgV1 = await encryptGroupMessage('Welcome everyone!', v1.cryptoKey, alice.publicKeyJwk, 1);
    expect(msgV1.encryption).toBe(GROUP_E2EE_ALGORITHM);
    expect(await decryptGroupMessage(msgV1, bobV1Key)).toEqual({ ok: true, text: 'Welcome everyone!' });
    expect(await decryptGroupMessage(msgV1, charlieV1Key)).toEqual({ ok: true, text: 'Welcome everyone!' });

    // Remove Charlie -> rotate to v2 wrapped for Alice & Bob ONLY
    const v2 = await generateGroupSymmetricKey();
    const bobV2Bundle = await wrapGroupKeyForMember(v2.rawKeyBytes, alice.privateKeyJwk, alice.publicKeyJwk, bob.publicKeyJwk);
    const bobV2Key = await unwrapGroupKey(bobV2Bundle, bob.privateKeyJwk);

    const msgV2 = await encryptGroupMessage('Post-rotation secret plan', v2.cryptoKey, alice.publicKeyJwk, 2);
    expect(msgV2.ciphertext).not.toContain('secret');
    expect(await decryptGroupMessage(msgV2, bobV2Key)).toEqual({ ok: true, text: 'Post-rotation secret plan' });
    expect((await decryptGroupMessage(msgV2, charlieV1Key)).ok).toBe(false);
  });
});
