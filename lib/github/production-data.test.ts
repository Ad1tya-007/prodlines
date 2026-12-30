import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseNextLink } from './client.ts';
import { rankTouchedFiles } from './history.ts';
import {
  aggregateTreeOwnership,
  isProductionSourceFile,
  ownershipFromBlame,
  planIncrementalBlame,
  selectBlameFiles,
  topFilePaths,
} from './tree-ownership.ts';

describe('parseNextLink', () => {
  it('reads the next page URL from a GitHub Link header', () => {
    const header =
      '<https://api.github.com/repositories/1/commits?page=2>; rel="next", <https://api.github.com/repositories/1/commits?page=5>; rel="last"';
    assert.equal(
      parseNextLink(header),
      'https://api.github.com/repositories/1/commits?page=2',
    );
    assert.equal(parseNextLink(null), null);
  });
});

describe('tree ownership', () => {
  it('keeps source files and skips generated or binary paths', () => {
    assert.equal(isProductionSourceFile('index.js', 100), true);
    assert.equal(isProductionSourceFile('node_modules/pkg/index.js', 100), false);
    assert.equal(isProductionSourceFile('logo.png', 100), false);
    assert.equal(isProductionSourceFile('package-lock.json', 100), false);
  });

  it('blames the largest source files up to the cap', () => {
    const blobs = [
      { path: 'a.js', type: 'blob', size: 10 },
      { path: 'b.js', type: 'blob', size: 50 },
      { path: 'logo.png', type: 'blob', size: 90 },
    ];
    const selected = selectBlameFiles(blobs);
    assert.deepEqual(
      selected.selected.map((file) => file.path),
      ['b.js', 'a.js'],
    );
    assert.equal(selected.truncated, false);
  });

  it('plans reuse when the blob SHA is unchanged', () => {
    const plan = planIncrementalBlame(
      [{ path: 'a.js', type: 'blob', sha: 'abc', size: 10 }],
      [{ path: 'a.js', blobSha: 'abc', linesByLogin: { ada: 2 } }],
    );
    assert.equal(plan.reused[0]?.linesByLogin.ada, 2);
    assert.equal(plan.stale.length, 0);
  });

  it('counts current lines from blame ranges', () => {
    const file = ownershipFromBlame('index.js', [
      { startingLine: 1, endingLine: 10, login: 'ada' },
      { startingLine: 11, endingLine: 12, login: 'grace' },
    ]);
    const totals = aggregateTreeOwnership([file]);
    assert.equal(totals.linesByLogin.ada, 10);
    assert.equal(totals.linesByLogin.grace, 2);
    assert.equal(totals.totalLines, 12);
    assert.deepEqual(topFilePaths(totals.filesByLogin.ada), ['index.js']);
  });
});

describe('top files', () => {
  it('ranks touched files by how often they appear', () => {
    assert.deepEqual(
      rankTouchedFiles(
        new Map([
          ['b.ts', 1],
          ['a.ts', 3],
          ['c.ts', 3],
        ]),
      ),
      ['a.ts', 'c.ts', 'b.ts'],
    );
  });
});
