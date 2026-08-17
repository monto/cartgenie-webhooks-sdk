import { describe, expect, it } from 'vitest';
import { verifySignature } from '../src/index';
import { TEST_SECRET, hmacHex } from './helpers';

const encoder = new TextEncoder();

describe('verifySignature', () => {
  it('accepts a valid signature over a string body', async () => {
    const body = '{"type":"new_order","payload":{}}';

    await expect(
      verifySignature({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).resolves.toBe(true);
  });

  it('accepts a valid signature over Uint8Array and ArrayBuffer bodies', async () => {
    const bytes = encoder.encode('{"type":"new_order","payload":{}}');
    const signature = hmacHex(bytes, TEST_SECRET);

    await expect(
      verifySignature({ rawBody: bytes, signature, secret: TEST_SECRET }),
    ).resolves.toBe(true);

    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);

    await expect(
      verifySignature({ rawBody: buffer, signature, secret: TEST_SECRET }),
    ).resolves.toBe(true);
  });

  it('accepts uppercase hex and surrounding whitespace', async () => {
    const body = '{"type":"new_order","payload":{}}';
    const signature = hmacHex(body, TEST_SECRET);

    await expect(
      verifySignature({ rawBody: body, signature: ` ${signature.toUpperCase()} `, secret: TEST_SECRET }),
    ).resolves.toBe(true);
  });

  it('verifies over the exact received bytes, including PHP-escaped non-ASCII', async () => {
    // PHP's flag-less json_encode escapes non-ASCII as \uXXXX and slashes as \/.
    const body = '{"type":"new_order","payload":{"name":"caf\\u00e9","url":"https:\\/\\/x"}}';

    await expect(
      verifySignature({ rawBody: body, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).resolves.toBe(true);

    // Re-serializing the parsed JSON produces different bytes and must fail.
    const reserialized = JSON.stringify(JSON.parse(body));

    await expect(
      verifySignature({ rawBody: reserialized, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).resolves.toBe(false);
  });

  it('verifies raw UTF-8 bytes', async () => {
    const bytes = encoder.encode('{"type":"x","payload":{"name":"café ☕"}}');

    await expect(
      verifySignature({ rawBody: bytes, signature: hmacHex(bytes, TEST_SECRET), secret: TEST_SECRET }),
    ).resolves.toBe(true);
  });

  it('rejects a tampered body', async () => {
    const body = '{"type":"new_order","payload":{"total":100}}';
    const tampered = '{"type":"new_order","payload":{"total":999}}';

    await expect(
      verifySignature({ rawBody: tampered, signature: hmacHex(body, TEST_SECRET), secret: TEST_SECRET }),
    ).resolves.toBe(false);
  });

  it('rejects a signature made with a different secret', async () => {
    const body = '{"type":"new_order","payload":{}}';

    await expect(
      verifySignature({ rawBody: body, signature: hmacHex(body, 'other-secret'), secret: TEST_SECRET }),
    ).resolves.toBe(false);
  });

  it('rejects malformed signatures without throwing', async () => {
    const body = '{"type":"new_order","payload":{}}';
    const valid = hmacHex(body, TEST_SECRET);

    for (const malformed of ['', 'zz', valid.slice(0, 32), `sha256=${valid}`, `${valid}00`]) {
      await expect(
        verifySignature({ rawBody: body, signature: malformed, secret: TEST_SECRET }),
      ).resolves.toBe(false);
    }
  });

  it('returns false for non-string signatures instead of throwing', async () => {
    const body = '{"type":"new_order","payload":{}}';

    for (const notAString of [undefined, null, 42, Symbol('sig')]) {
      await expect(
        verifySignature({
          rawBody: body,
          signature: notAString as unknown as string,
          secret: TEST_SECRET,
        }),
      ).resolves.toBe(false);
    }
  });

  it('verifies a Uint8Array view with a nonzero byteOffset', async () => {
    const bodyBytes = encoder.encode('{"type":"new_order","payload":{"total":42}}');
    const padded = new Uint8Array(bodyBytes.length + 16).fill(0x7a);
    padded.set(bodyBytes, 8);
    const view = new Uint8Array(padded.buffer, 8, bodyBytes.length);

    await expect(
      verifySignature({
        rawBody: view,
        signature: hmacHex(bodyBytes, TEST_SECRET),
        secret: TEST_SECRET,
      }),
    ).resolves.toBe(true);
  });

  it('throws on an empty secret', async () => {
    await expect(
      verifySignature({ rawBody: '{}', signature: 'a'.repeat(64), secret: '' }),
    ).rejects.toThrow(TypeError);
  });
});
