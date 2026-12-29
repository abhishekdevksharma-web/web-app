import assert from 'node:assert/strict';
import test from 'node:test';
import {
  estimateUpdateSizeBytes,
  formatUpdateSize,
  getUpdateSizeBytes,
  PATCH_UPDATE_PROMPT_THRESHOLD_BYTES,
  shouldPromptForPatchUpdate,
} from './update-size';

test('reads the published size from Expo update metadata', () => {
  assert.equal(
    getUpdateSizeBytes({
      extra: { expoClient: { extra: { updateSizeBytes: 12_345 } } },
    }),
    12_345,
  );
  assert.equal(getUpdateSizeBytes({ extra: { updateSizeBytes: 6789 } }), 6789);
  assert.equal(getUpdateSizeBytes({ extra: { updateSizeBytes: '123' } }), null);
});

test('prompts only for patches larger than 10 MB or with unknown size', () => {
  assert.equal(shouldPromptForPatchUpdate(PATCH_UPDATE_PROMPT_THRESHOLD_BYTES), false);
  assert.equal(shouldPromptForPatchUpdate(PATCH_UPDATE_PROMPT_THRESHOLD_BYTES + 1), true);
  assert.equal(shouldPromptForPatchUpdate(null), true);
});

test('estimates the total size of unique launch and update assets', async () => {
  const manifest = {
    launchAsset: { url: 'https://updates.example/launch.js' },
    assets: [
      { url: 'https://updates.example/image.png' },
      { url: 'https://updates.example/image.png' },
    ],
  };
  const sizes: Record<string, string> = {
    'https://updates.example/launch.js': '2048',
    'https://updates.example/image.png': '4096',
  };
  const head: typeof fetch = async (input) => {
    const url = String(input);
    return new Response(null, {
      headers: { 'content-length': sizes[url] },
    });
  };

  assert.equal(await estimateUpdateSizeBytes(manifest, head), 6144);
});

test('returns no estimate when an asset size is unavailable', async () => {
  const head: typeof fetch = async () => new Response(null);

  assert.equal(
    await estimateUpdateSizeBytes(
      { launchAsset: { url: 'https://updates.example/launch.js' }, assets: [] },
      head,
    ),
    null,
  );
});

test('formats estimated sizes in KB and MB', () => {
  assert.equal(formatUpdateSize(512), '1 KB');
  assert.equal(formatUpdateSize(1536), '2 KB');
  assert.equal(formatUpdateSize(1_572_864), '1.5 MB');
});
