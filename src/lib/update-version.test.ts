import assert from 'node:assert/strict';
import test from 'node:test';
import { getUpdateVersion, isPatchUpdate } from './update-version';

test('extracts a valid update version from an Expo update manifest', () => {
  assert.equal(
    getUpdateVersion({
      extra: { expoClient: { extra: { updateVersion: '1.2.3' } } },
    }),
    '1.2.3',
  );
  assert.equal(
    getUpdateVersion({ extra: { updateVersion: '2.4.6' } }),
    '2.4.6',
  );
});

test('silently classifies only a higher patch in the same major and minor line', () => {
  assert.equal(isPatchUpdate('1.2.3', '1.2.4'), true);
  assert.equal(isPatchUpdate('1.2.3', '1.3.0'), false);
  assert.equal(isPatchUpdate('1.2.3', '2.0.0'), false);
  assert.equal(isPatchUpdate('1.2.3', '1.2.3'), false);
  assert.equal(isPatchUpdate('1.2.3', null), false);
});

test('ignores malformed update version metadata', () => {
  assert.equal(
    getUpdateVersion({
      extra: { expoClient: { extra: { updateVersion: 'v1.2.3' } } },
    }),
    null,
  );
});
