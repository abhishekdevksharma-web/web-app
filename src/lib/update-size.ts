export const PATCH_UPDATE_PROMPT_THRESHOLD_BYTES = 10 * 1024 * 1024;

export function getUpdateSizeBytes(updateManifest: unknown): number | null {
  if (!updateManifest || typeof updateManifest !== 'object') return null;
  const record = updateManifest as Record<string, unknown>;
  const extra = record.extra;
  if (!extra || typeof extra !== 'object') return null;

  const extraRecord = extra as Record<string, unknown>;
  const expoClient = extraRecord.expoClient;
  const expoExtra =
    expoClient && typeof expoClient === 'object'
      ? (expoClient as Record<string, unknown>).extra
      : extraRecord;
  if (!expoExtra || typeof expoExtra !== 'object') return null;

  const size = (expoExtra as Record<string, unknown>).updateSizeBytes;
  return typeof size === 'number' && Number.isSafeInteger(size) && size > 0
    ? size
    : null;
}

export function shouldPromptForPatchUpdate(sizeBytes: number | null): boolean {
  return sizeBytes === null || sizeBytes > PATCH_UPDATE_PROMPT_THRESHOLD_BYTES;
}

function getAssetUrls(updateManifest: unknown): string[] {
  if (!updateManifest || typeof updateManifest !== 'object') return [];
  const record = updateManifest as Record<string, unknown>;
  const assets = Array.isArray(record.assets) ? record.assets : [];
  const allAssets = [record.launchAsset, ...assets];
  const urls = allAssets.flatMap((asset) => {
    if (!asset || typeof asset !== 'object') return [];
    const url = (asset as Record<string, unknown>).url;
    return typeof url === 'string' && url.length > 0 ? [url] : [];
  });
  return [...new Set(urls)];
}

async function getAssetSize(url: string, head: typeof fetch): Promise<number | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await head(url, { method: 'HEAD', signal: controller.signal });
    if (!response.ok) return null;
    const contentLength = response.headers.get('content-length');
    if (!contentLength) return null;
    const bytes = Number(contentLength);
    return Number.isSafeInteger(bytes) && bytes > 0 ? bytes : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function estimateUpdateSizeBytes(
  updateManifest: unknown,
  head: typeof fetch = fetch,
): Promise<number | null> {
  const urls = getAssetUrls(updateManifest);
  if (urls.length === 0) return null;

  const sizes = await Promise.all(urls.map((url) => getAssetSize(url, head)));
  if (sizes.some((size) => size === null)) return null;
  return sizes.reduce<number>((total, size) => total + (size ?? 0), 0);
}

export function formatUpdateSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
