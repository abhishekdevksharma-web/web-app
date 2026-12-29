import * as BrowserStorage from './browser-storage';

export type TeamMember = {
  id: string;
  uid: string;
  name: string;
  createdAt: string;
};

export type TeamProfile = {
  bgmiName: string | null;
  bgmiUid: string | null;
};

export type TeamCache = {
  version: 1;
  members: TeamMember[];
  profile: TeamProfile | null;
};

const TEAM_CACHE_KEY_PREFIX = 'bge.player.team-cache.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isTeamMember(value: unknown): value is TeamMember {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.uid === 'string' &&
    typeof value.name === 'string' &&
    typeof value.createdAt === 'string'
  );
}

function isTeamProfile(value: unknown): value is TeamProfile | null {
  return (
    value === null ||
    (isRecord(value) &&
      (value.bgmiName === null || typeof value.bgmiName === 'string') &&
      (value.bgmiUid === null || typeof value.bgmiUid === 'string'))
  );
}

function parseTeamCache(value: string): TeamCache | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.members)) {
      return null;
    }
    if (!isTeamProfile(parsed.profile)) return null;
    if (!parsed.members.every(isTeamMember)) return null;
    return {
      version: 1,
      members: parsed.members,
      profile: parsed.profile,
    };
  } catch {
    return null;
  }
}

function teamCacheKey(userId: string) {
  return `${TEAM_CACHE_KEY_PREFIX}${userId}`;
}

async function discardInvalidTeamCache(userId: string) {
  try {
    await BrowserStorage.deleteItemAsync(teamCacheKey(userId));
  } catch (error) {
    console.error(
      'Could not remove the stale team cache from browser session storage; continuing with server data.',
      error,
    );
  }
}

export async function readTeamCache(userId: string): Promise<TeamCache | null> {
  const value = await BrowserStorage.getItemAsync(teamCacheKey(userId));
  if (value === null) return null;
  const cached = parseTeamCache(value);
  if (cached) return cached;
  await discardInvalidTeamCache(userId);
  return null;
}

export function writeTeamCache(userId: string, cache: TeamCache): Promise<void> {
  return BrowserStorage.setItemAsync(teamCacheKey(userId), JSON.stringify(cache));
}

export function deleteTeamCache(userId: string): Promise<void> {
  return BrowserStorage.deleteItemAsync(teamCacheKey(userId));
}
