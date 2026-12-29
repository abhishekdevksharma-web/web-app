export function isSecureStoreDecryptionError(error: unknown): boolean {
  return (
    error instanceof Error &&
    /could not decrypt|keystore operation failed/i.test(error.message)
  );
}
