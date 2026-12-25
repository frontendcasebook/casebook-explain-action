import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const env = process.env;
const files = process.argv.slice(2);
if (!files.length) {
  console.log('::error::No report file matched the files input.');
  process.exit(2);
}

const args = [env.EXPLAIN_BIN, ...files, '--json'];
for (const [flag, value] of [['--budget', env.INPUT_BUDGET], ['--forbid', env.INPUT_FORBID], ['--budget-eager', env.INPUT_BUDGET_EAGER], ['--fail-on', env.INPUT_FAIL_ON]]) {
  if (value) args.push(flag, value);
}
const run = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
process.stderr.write(run.stderr ?? '');
const results = run.stdout?.trim() ? JSON.parse(run.stdout) : [];

const want = (env.INPUT_FAIL_ON ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const fails = (f) => f.fails || (f.level === 'fix' && (want.includes('any') || want.includes(f.id) || want.includes(`${f.tool}:${f.id}`)));
// Report text is the user's own data; keep it from becoming HTML in the summary.
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

let md = '## Frontend Casebook explain\n';
let total = 0;
let failing = 0;
for (const r of results) {
  total += r.findings.length;
  md += `\n### ${esc(r.file)}\n\n${esc(r.summary)}\n\n`;
  if (!r.findings.length) {
    md += 'No problems found.\n';
    console.log(`${r.file}: no problems found.`);
    continue;
  }
  const bad = r.findings.filter(fails).length;
  failing += bad;
  console.log(`${r.file}: ${r.findings.length} finding(s)${bad ? `, ${bad} fail the build` : ''}.`);
  md += `<details open><summary>${r.findings.length} finding(s)${bad ? `, ${bad} fail the build` : ''}</summary>\n\n`;
  for (const f of r.findings) {
    md += `- ${fails(f) ? '✗ ' : f.level === 'fix' ? '' : 'Note: '}**${esc(f.title)}**${f.detail ? ` (${esc(f.detail)})` : ''}`;
    if (f.why) md += `. ${esc(f.why)}`;
    if (f.fix) md += ` **Fix:** ${esc(f.fix)}`;
    if (f.case) md += ` [Read the case](${f.case})`;
    md += '\n';
    for (const i of (f.items ?? []).slice(0, 10)) md += `  - ${esc(i)}\n`;
    if (f.items?.length > 10) md += `  - and ${f.items.length - 10} more\n`;
  }
  md += '\n</details>\n';
}
if (want.length || env.INPUT_FORBID || env.INPUT_BUDGET_EAGER) md += `\n${failing ? `**${failing} finding(s) fail the build.**` : 'Nothing fails the build.'}\n`;

if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, md);
if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `findings=${total}\nfailing=${failing}\n`);
process.exit(run.status ?? 2);
