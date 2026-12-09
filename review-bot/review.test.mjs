import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addedLines, analyze, buildReview, MARKER } from './review.mjs';

test('addedLines maps added lines to new-file line numbers', () => {
  const patch = [
    '@@ -1,3 +1,4 @@',
    ' const a = 1;',
    '-const b = 2;',
    '+const b = 3;',
    '+console.log(b);',
    ' export { a };',
  ].join('\n');
  assert.deepEqual(addedLines(patch), [
    { line: 2, text: 'const b = 3;' },
    { line: 3, text: 'console.log(b);' },
  ]);
});

test('detects debug output, secrets, eval and TODO on added lines only', () => {
  const patch = [
    '@@ -0,0 +1,5 @@',
    '+const key = "sk-live-123456789";',
    "+const apiKey = 'abcdefghijk';",
    '+eval(userInput);',
    '+console.log("hi");',
    '+// TODO: remove',
  ].join('\n');
  const { findings } = analyze([{ filename: 'src/app.js', additions: 5, deletions: 0, patch }]);
  const rules = findings.map((f) => `${f.line}:${f.rule}`);
  assert.deepEqual(rules, ['1:secret', '2:secret', '3:eval', '4:debug-output', '5:todo']);
});

test('catches Stripe-style keys and camelCase key names', () => {
  const patch = '@@ -0,0 +1,2 @@\n+const stripeKey = "sk_live_51HqExampleSecret";\n+const dbPassword = "hunter2hunter2";';
  const { findings } = analyze([{ filename: 'src/p.js', additions: 2, deletions: 0, patch }]);
  assert.deepEqual(findings.map((f) => `${f.line}:${f.rule}`), ['1:secret', '2:secret']);
});

test('ignores removed lines and skipped paths', () => {
  const patch = '@@ -1 +1 @@\n-console.log("old");\n+const x = 1;';
  const r = analyze([
    { filename: 'src/a.js', additions: 1, deletions: 1, patch },
    { filename: 'docs/readme.md', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+TODO' },
    { filename: 'review-bot/review.mjs', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+console.log(1)' },
  ]);
  assert.equal(r.findings.length, 0);
});

test('notes source changes without tests and large PRs', () => {
  const r = analyze([
    { filename: 'src/a.js', additions: 300, deletions: 200, patch: '@@ -0,0 +1 @@\n+const x = 1;' },
  ]);
  assert.ok(r.notes.some((n) => n.includes('no test files')));
  assert.ok(r.notes.some((n) => n.includes('Large change (500 lines)')));

  const withTests = analyze([
    { filename: 'src/a.js', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+const x = 1;' },
    { filename: 'test/a.test.js', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+test();' },
  ]);
  assert.equal(withTests.notes.length, 0);
});

test('buildReview posts only COMMENT events with a marker and inline comments', () => {
  const review = buildReview(
    analyze([{ filename: 'src/a.js', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@\n+eval(x)' }]),
  );
  assert.equal(review.event, 'COMMENT');
  assert.ok(review.body.startsWith(MARKER));
  assert.equal(review.comments[0].path, 'src/a.js');
  assert.equal(review.comments[0].side, 'RIGHT');

  const clean = buildReview(analyze([]));
  assert.match(clean.body, /No issues found/);
  assert.equal(clean.comments.length, 0);
});
