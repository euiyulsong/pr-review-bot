// Rule-based PR review bot.
// Runs in GitHub Actions. Reads the PR's changed files, checks the added lines
// against a few rules, and posts one review (event: COMMENT) with inline comments.

export const MARKER = '<!-- pr-review-bot -->';
const SKIP_PATH = /(^|\/)review-bot\//;          // do not review the bot itself
const NON_CODE = /\.(md|lock|png|jpe?g|gif|svg|ico)$/i;
const TEST_FILE = /(^|\/)(tests?|__tests__)\/|\.(test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$/i;
const SOURCE_FILE = /\.(m?js|ts|tsx|jsx|py)$/i;
const LARGE_PR_LINES = 400;

export const RULES = [
  {
    id: 'secret',
    severity: 'error',
    re: /AKIA[0-9A-Z]{16}|\b(sk|rk)_(live|test)_[0-9A-Za-z]{10,}|\b\w*(password|passwd|secret|token|key)\w*\s*[:=]\s*["'][^"']{8,}["']/i,
    message: 'Possible hard-coded secret. Move it to an environment variable or secret store.',
  },
  {
    id: 'eval',
    severity: 'error',
    re: /\beval\(|new Function\(/,
    message: 'Avoid `eval` / `new Function`: it executes arbitrary strings.',
  },
  {
    id: 'debug-output',
    severity: 'warning',
    re: /\bconsole\.(log|debug)\(|^\s*debugger;?\s*$|^\s*print\(/,
    message: 'Debug output left in the code. Remove it or use the project logger.',
  },
  {
    id: 'todo',
    severity: 'info',
    re: /\b(TODO|FIXME)\b/,
    message: 'Unresolved TODO/FIXME. Track it in an issue or resolve it before merging.',
  },
];

// Returns [{ line, text }] for every line the patch adds (new-file line numbers).
export function addedLines(patch = '') {
  const out = [];
  let n = 0;
  for (const raw of patch.split('\n')) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) { n = parseInt(hunk[1], 10); continue; }
    if (raw.startsWith('+')) { out.push({ line: n, text: raw.slice(1) }); n++; }
    else if (raw.startsWith('-') || raw.startsWith('\\')) { /* removed line / "no newline" marker */ }
    else if (raw.startsWith(' ')) { n++; }                 // context line
  }
  return out;
}

// files: the GitHub "list pull request files" payload.
export function analyze(files) {
  const findings = [];
  const notes = [];

  for (const f of files) {
    if (!f.patch || SKIP_PATH.test(f.filename) || NON_CODE.test(f.filename)) continue;
    for (const { line, text } of addedLines(f.patch)) {
      for (const rule of RULES) {
        if (rule.re.test(text)) {
          findings.push({ path: f.filename, line, rule: rule.id, severity: rule.severity, message: rule.message });
        }
      }
    }
  }

  const changedSource = files.filter((f) => SOURCE_FILE.test(f.filename) && !TEST_FILE.test(f.filename));
  const changedTests = files.filter((f) => TEST_FILE.test(f.filename));
  if (changedSource.length > 0 && changedTests.length === 0) {
    notes.push('Source files changed but no test files were touched.');
  }

  const totalLines = files.reduce((s, f) => s + (f.additions || 0) + (f.deletions || 0), 0);
  if (totalLines > LARGE_PR_LINES) {
    notes.push(`Large change (${totalLines} lines). Consider splitting it into smaller PRs.`);
  }

  return { findings, notes, totalLines };
}

export function buildReview(result) {
  const { findings, notes, totalLines } = result;
  const count = (sev) => findings.filter((f) => f.severity === sev).length;

  const lines = [MARKER, '### 🤖 PR Review Bot', ''];
  if (findings.length === 0 && notes.length === 0) {
    lines.push(`No issues found by the rule-based checks (${totalLines} changed lines reviewed).`);
  } else {
    lines.push(`Found **${count('error')}** error(s), **${count('warning')}** warning(s), **${count('info')}** info(s) in ${totalLines} changed lines.`);
    if (notes.length) {
      lines.push('', '**Notes**', ...notes.map((n) => `- ${n}`));
    }
    if (findings.length) {
      lines.push('', 'Inline comments are attached to the lines below.');
    }
  }
  return {
    event: 'COMMENT', // the bot never requests changes or approves; humans decide
    body: lines.join('\n'),
    comments: findings.slice(0, 50).map((f) => ({
      path: f.path,
      line: f.line,
      side: 'RIGHT',
      body: `**${f.severity.toUpperCase()}** (${f.rule}): ${f.message}`,
    })),
  };
}

async function gh(path, { method = 'GET', body } = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

async function listPullFiles(repo, number) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await gh(`/repos/${repo}/pulls/${number}/files?per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

async function main() {
  const repo = process.env.GITHUB_REPOSITORY;
  const number = process.env.PR_NUMBER;
  if (!repo || !number || !process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_REPOSITORY, PR_NUMBER and GITHUB_TOKEN are required');
  }
  const files = await listPullFiles(repo, number);
  const result = analyze(files);
  const review = buildReview(result);
  const payload = review;
  await gh(`/repos/${repo}/pulls/${number}/reviews`, { method: 'POST', body: payload });
  console.log(JSON.stringify({
    pr: number,
    files: files.length,
    findings: result.findings.length,
    notes: result.notes,
    posted: payload.comments.length,
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
