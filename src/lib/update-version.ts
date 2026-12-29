type SemanticVersion = {
  major: number;
  minor: number;
  patch: number;
};

function parseSemanticVersion(value: unknown): SemanticVersion | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  if (!match) return null;

  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

export function getUpdateVersion(updateManifest: unknown): string | null {
  if (!updateManifest || typeof updateManifest !== 'object') return null;
  const manifestRecord = updateManifest as Record<string, unknown>;
  const extra = manifestRecord.extra;
  if (!extra || typeof extra !== 'object') return null;
  const extraRecord = extra as Record<string, unknown>;
  let expoExtra: unknown = extraRecord;
  if ('expoClient' in extraRecord) {
    const expoClient = extraRecord.expoClient;
    if (!expoClient || typeof expoClient !== 'object') return null;
    expoExtra = (expoClient as Record<string, unknown>).extra;
  }
  if (!expoExtra || typeof expoExtra !== 'object') return null;

  const version = (expoExtra as Record<string, unknown>).updateVersion;
  if (typeof version !== 'string' || !parseSemanticVersion(version)) return null;
  return version;
}

export function isPatchUpdate(currentVersion: string, targetVersion: string | null) {
  const current = parseSemanticVersion(currentVersion);
  const target = parseSemanticVersion(targetVersion);
  return Boolean(
    current &&
      target &&
      current.major === target.major &&
      current.minor === target.minor &&
      target.patch > current.patch,
  );
}
