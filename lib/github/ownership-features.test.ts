import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { survivingRatio } from './half-life.ts';
import { busFactor, herfindahlIndex, knowledgeRisk } from './risk.ts';
import { parseMailmap, resolveIdentity, mergeLinesByIdentity } from './identity.ts';
import {
  parseCodeowners,
  matchCodeowners,
  codeownersDrift,
} from './codeowners.ts';
import {
  buildOwnershipTree,
  treeTotalsMatchFiles,
} from './ownership-tree.ts';
import { applyDiffToOwnership } from './pr-impact.ts';
import { planIncrementalBlame } from './tree-ownership.ts';
import { parseRateLimit, hasRateLimitBudget } from './client.ts';
import { isSyncDue, leaseExpired } from './sync-schedule.ts';
import {
  canServePublicSnapshot,
  canServeSharedSnapshot,
} from './access.ts';

describe('survivingRatio', () => {
  it('bounds the share of added lines that survive to 0-100', () => {
    assert.equal(survivingRatio(40, 80), 50);
    assert.equal(survivingRatio(200, 50), 100);
    assert.equal(survivingRatio(0, 10), 0);
    assert.equal(survivingRatio(10, 0), null);
  });
});

describe('knowledge risk', () => {
  it('computes bus factor and concentration', () => {
    const people = [
      { username: 'ada', productionLOC: 60 },
      { username: 'grace', productionLOC: 30 },
      { username: 'alan', productionLOC: 10 },
    ];
    assert.equal(busFactor(people), 1);
    assert.equal(herfindahlIndex(people), 0.46);
    const risk = knowledgeRisk(people, [
      {
        path: 'lib',
        productionLOC: 10,
        owners: [{ login: 'ada', lines: 10 }],
      },
    ]);
    assert.deepEqual(risk.soleOwnerDirectories, ['lib']);
  });
});

describe('identity resolution', () => {
  it('maps mailmap aliases onto a canonical identity', () => {
    const mailmap = parseMailmap(
      'Jane Doe <jane@example.com> <jane@old.example>\n',
    );
    const resolved = resolveIdentity(
      { login: '', name: 'Jane', email: 'jane@old.example' },
      mailmap,
    );
    assert.equal(resolved.key, 'jane@example.com');
    const merged = mergeLinesByIdentity(
      [{ path: 'a.ts', linesByLogin: { 'jane@old.example': 4, jane: 2 } }],
      new Map([
        ['jane@old.example', resolved],
        ['jane', { key: 'jane', unresolved: false }],
      ]),
    );
    assert.equal(merged[0]?.linesByLogin['jane@example.com'], 4);
    assert.equal(merged[0]?.linesByLogin.jane, 2);
  });
});

describe('CODEOWNERS', () => {
  const rules = parseCodeowners(`
# comment
* @org/team
*.ts @ada
/lib/ @grace
`);

  it('uses last matching rule', () => {
    assert.equal(matchCodeowners('index.ts', rules)?.owners.includes('ada'), true);
    assert.equal(matchCodeowners('lib/stats.ts', rules)?.owners.includes('grace'), true);
  });

  it('flags drift when blame owner is not declared', () => {
    const drift = codeownersDrift(
      [{ path: 'index.ts', linesByLogin: { bob: 12 } }],
      rules,
    );
    assert.equal(drift.present, true);
    assert.equal(drift.mismatches[0]?.topOwner, 'bob');
  });
});

describe('directory ownership', () => {
  it('rolls file totals up to directories', () => {
    const files = [
      { path: 'lib/a.ts', linesByLogin: { ada: 4 } },
      { path: 'lib/b.ts', linesByLogin: { grace: 6 } },
    ];
    const tree = buildOwnershipTree(files);
    assert.equal(tree.productionLOC, 10);
    assert.equal(treeTotalsMatchFiles(tree, files), true);
    assert.equal(tree.children[0]?.path, 'lib');
  });
});

describe('PR impact', () => {
  it('attributes additions to the author and removes deleted lines', () => {
    const impact = applyDiffToOwnership(
      [{ path: 'a.ts', linesByLogin: { ada: 10, grace: 5 } }],
      [{ filename: 'a.ts', additions: 4, deletions: 3 }],
      'ada',
    );
    const ada = impact.contributors.find((entry) => entry.username === 'ada');
    assert.equal(ada?.productionLOC, 11);
    assert.equal(impact.productionLOC, 16);
  });
});

describe('incremental blame', () => {
  it('reuses cache entries with the same blob SHA', () => {
    const plan = planIncrementalBlame(
      [
        { path: 'a.ts', type: 'blob', sha: 'aaa' },
        { path: 'b.ts', type: 'blob', sha: 'bbb' },
      ],
      [{ path: 'a.ts', blobSha: 'aaa', linesByLogin: { ada: 3 } }],
    );
    assert.equal(plan.reused.length, 1);
    assert.deepEqual(
      plan.stale.map((file) => file.path),
      ['b.ts'],
    );
  });
});

describe('rate limit and schedule', () => {
  it('parses GitHub rate limit headers', () => {
    const snapshot = parseRateLimit(
      new Headers({
        'x-ratelimit-remaining': '12',
        'x-ratelimit-reset': '1700000000',
      }),
    );
    assert.equal(snapshot.remaining, 12);
    assert.equal(typeof hasRateLimitBudget, 'function');
  });

  it('treats hourly sync as due after an hour', () => {
    const now = Date.parse('2026-12-30T12:00:00.000Z');
    assert.equal(isSyncDue('2026-12-30T10:00:00.000Z', 'hourly', now), true);
    assert.equal(isSyncDue('2026-12-30T11:30:00.000Z', 'hourly', now), false);
    assert.equal(leaseExpired(null, now), true);
  });
});

describe('shared snapshot access', () => {
  it('never treats a private repo as publicly servable', () => {
    assert.equal(
      canServePublicSnapshot({
        ok: true,
        status: 200,
        private: true,
        id: 1,
        defaultBranch: 'main',
      }),
      false,
    );
    assert.equal(
      canServeSharedSnapshot({
        ok: false,
        status: 404,
        private: true,
        id: null,
        defaultBranch: null,
      }),
      false,
    );
  });
});
