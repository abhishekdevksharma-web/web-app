import assert from 'node:assert/strict';
import test from 'node:test';
import { isSecureStoreDecryptionError } from './secure-store';

test('recognizes SecureStore keystore decryption failures', () => {
  assert.equal(
    isSecureStoreDecryptionError(
      new Error("Could not decrypt the key. Keystore operation failed."),
    ),
    true,
  );
});

test('does not classify unrelated or non-Error failures as decryption errors', () => {
  assert.equal(isSecureStoreDecryptionError(new Error('Network request failed.')), false);
  assert.equal(isSecureStoreDecryptionError('Keystore operation failed.'), false);
});
