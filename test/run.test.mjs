import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const runMjs = fileURLToPath(new URL('../run.mjs', import.meta.url));
const fx = (n) => fileURLToPath(new URL(`fixtures/${n}`, import.meta.url));

function run(files, inputs = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'explain-action-'));
  const summary = join(dir, 'summary.md');
  const output = join(dir, 'output');
  writeFileSync(summary, '');
  writeFileSync(output, '');
  const r = spawnSync(process.execPath, [runMjs, ...files], { encoding: 'utf8', env: { ...process.env, ...inputs, GITHUB_STEP_SUMMARY: summary, GITHUB_OUTPUT: output } });
  return { status: r.status, stdout: r.stdout, summary: readFileSync(summary, 'utf8'), output: Object.fromEntries(readFileSync(output, 'utf8').trim().split('\n').filter(Boolean).map((l) => l.split('='))) };
}

test('writes every finding with its case to the summary and only reports by default', () => {
  const r = run([fx('lighthouse.json'), fx('bundle-stats.json')]);
  assert.equal(r.status, 0);
  assert.equal(r.output.findings, '39');
  assert.equal(r.output.failing, '0');
  assert.match(r.summary, /### lighthouse\.json/);
  assert.match(r.summary, /\*\*1 chunk over 200 KB\*\*.*\[Read the case\]\(https:\/\/frontendcasebook\.com\/bundle-budget-ci-gate\/\)/);
  assert.match(r.summary, /  - dist-esbuild\/admin-GBTYYF72\.js/);
  assert.doesNotMatch(r.summary, /fail the build/);
});

test('fail-on fails the step and marks the finding', () => {
  const r = run([fx('bundle-stats.json')], { INPUT_FAIL_ON: 'big-chunk' });
  assert.equal(r.status, 1);
  assert.equal(r.output.failing, '1');
  assert.match(r.summary, /- ✗ \*\*1 chunk over 200 KB\*\*/);
  assert.match(r.summary, /\*\*1 finding\(s\) fail the build\.\*\*/);
});

test('a raised budget clears the finding', () => {
  const r = run([fx('bundle-stats.json')], { INPUT_BUDGET: '5000', INPUT_FAIL_ON: 'big-chunk' });
  assert.equal(r.status, 0);
  assert.equal(r.output.failing, '0');
});

test('no matching file is an error, and so is a missing file, but the others are still explained', () => {
  assert.equal(run([]).status, 2);
  const r = run([fx('missing.json'), fx('bundle-stats.json')]);
  assert.equal(r.status, 2);
  assert.equal(r.output.findings, '3');
});

test('report text cannot inject HTML into the summary', () => {
  const dir = mkdtempSync(join(tmpdir(), 'explain-action-'));
  const headers = join(dir, '<img src=x onerror=alert(1)>.txt');
  writeFileSync(headers, 'HTTP/2 200\ncontent-type: text/html\n');
  const r = run([headers]);
  assert.doesNotMatch(r.summary, /<img/);
  assert.match(r.summary, /&lt;img/);
});
