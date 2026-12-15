import { spawnSync } from 'node:child_process';
import { existsSync, linkSync, readFileSync, renameSync, rmdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const project = '.claude/settings.json';
const local = '.claude/settings.local.json';
const bad = '{"model": ?}';
const json = JSON.stringify;

export function rcCases({ test, cli, audit, machine, partial, check, privateOutput, links, browser,
  marker, home, pkg, put, snapshot, skill, has }) {
  const file = (root, name) => {
    const data = readFileSync(join(root, name), 'utf8');
    privateOutput(data);
    return data;
  };

  test('RC01 compare: three displayed, two omitted, verbose complete', (root) => {
    const dirs = ['one', 'two', 'three', 'four'];
    put(root, 'CLAUDE.md', 'Only Claude\n');
    for (let i = 0; i <= dirs.length; i++) {
      put(root, join(...dirs.slice(0, i), 'AGENTS.md'), `Codex level ${i}\n`);
    }
    const args = ['compare', '--agents', 'claude,codex', '--cwd', join(...dirs)];
    const report = machine(root, args, 0);
    const side = report.comparison.find((row) => row.key === 'instructions').codex;
    check(side.count === 5 && new Set(side.sources).size === 5, 'expected five distinct Codex sources');
    const summary = cli(root, args, 0, { columns: 160 }).stdout;
    const verbose = cli(root, [...args, '--verbose'], 0, { columns: 160 }).stdout;
    const names = side.sources.map((id) => report.sources.find((s) => s.id === id))
      .sort((a, b) => a.level - b.level).map((s) => s.path);
    const omitted = /(?:\+\s*2\b|\b2\s+(?:more|remaining|omitted|additional|others|hidden))/i;
    const gap = summary.search(omitted);
    check(summary.match(/AGENTS\.md/g)?.length === 3 && summary.includes(`${names[0]},`) &&
      summary.indexOf(names[1]) > summary.indexOf(names[0]) && gap > summary.indexOf(names[1]) &&
      summary.indexOf(names.at(-1)) > gap, 'compact summary lost first, nearest or omitted sources');
    let position = -1;
    for (const name of names) {
      position = verbose.indexOf(name, position + 1);
      check(position >= 0, 'missing or out-of-order verbose source');
    }
    check(!omitted.test(verbose),
      'verbose still reports hidden sources');
  });

  test('RC01 missing skill is distinguishable and repaired', (root) => {
    const folder = `.claude/skills/${marker}`;
    const absent = audit(root);
    check(!has(absent, 'AL1004'), 'absence presented as a missing skill');
    put(root, `${folder}/README.md`, `Not a skill ${marker}`);
    const missing = audit(root, [0, 1]);
    const ids = new Set(missing.findings.filter((f) => f.id === 'AL1004')
      .flatMap((f) => f.locations.map((l) => l.source)));
    check(missing.sources.some((s) => ids.has(s.id) && s.kind === 'skill') &&
      missing.entries.some((e) => e.key === 'skills' &&
        e.contributions.some((c) => ids.has(c.location.source) && c.status === 'undiscoverable')),
    'missing skill lacks an opaque AL1004 source with undiscoverable status');
    put(root, `${folder}/SKILL.md`, skill('available'));
    const restored = audit(root, [0, 1]);
    check(!has(restored, 'AL1004') && restored.entries.some((e) =>
      e.key === 'skills' && e.contributions.some((c) => c.status === 'candidate')),
    'adding a valid manifest did not recover discovery');
  });

  test('RC02 fixed source identity survives earlier additions and line drift', (root) => {
    put(root, local, bad);
    const identity = (report) => {
      const source = report.sources.find((s) => s.path === local);
      const finding = report.findings.find((f) => f.id === 'AL1001' &&
        f.locations.some((l) => l.source === source?.id));
      check(finding, 'missing local finding');
      return finding.fingerprint;
    };
    const first = identity(audit(root, 1));
    put(root, project, '{}');
    check(identity(audit(root, 1)) === first, 'earlier source changed fingerprint');
    put(root, local, `\n\n${bad}`);
    put(root, project, bad);
    const changed = audit(root, 1);
    const errors = changed.findings.filter((f) => f.id === 'AL1001');
    check(identity(changed) === first && new Set(errors.map((f) => f.fingerprint)).size === 2,
      'line drift or nearby same-rule finding broke stable identity');
    check(cli(root, ['explain', first], [0, 1]).stdout.includes('AL1001'), 'stale explain selector');
  });

  const createBaseline = ['audit', '--format', 'baseline', '--out', 'base.json', '--fail-on', 'none'];
  const withBaseline = ['--baseline', 'base.json'];
  test('RC03 explicit baseline, new findings, input protection and recovery', (root) => {
    put(root, local, bad);
    cli(root, createBaseline, 0);
    const saved = file(root, 'base.json');
    const schema = JSON.parse(readFileSync(join(pkg, 'schemas', 'baseline-v1.json')));
    const baseline = JSON.parse(saved);
    check(schema.required.every((key) => Object.hasOwn(baseline, key)), 'baseline lacks required fields');
    check(baseline.kind === 'configclue-baseline' && baseline.schemaVersion === '1.0' &&
      baseline.version === 1, 'new baseline identity or version incorrect');
    const prior = audit(root, 1).findings.find((f) => f.id === 'AL1001');
    check(prior.binding === 'fixed-slot' && baseline.fingerprints.includes(prior.fingerprint),
      'baseline missed fixed original fingerprint');
    const repeat = audit(root, 0, withBaseline);
    check(repeat.policy.baseline && repeat.policy.newFindings === 0 &&
      repeat.findings.some((f) => f.fingerprint === prior.fingerprint && f.isNew === false),
    'baseline lost original finding or marked it new');
    put(root, project, '{}');
    audit(root, 0, withBaseline);
    put(root, project, bad);
    const changed = audit(root, 1, withBaseline);
    check(changed.policy.newFindings === 1 && changed.findings.some((f) =>
      f.id === 'AL1001' && f.fingerprint !== prior.fingerprint && f.isNew),
      'new same-rule finding not identified');
    put(root, project, '{}');
    audit(root, 0, withBaseline);
    cli(root, createBaseline, 2);
    cli(root, ['audit', ...withBaseline, '--out', 'base.json', '--overwrite'], 2);
    check(file(root, 'base.json') === saved, 'baseline overwritten');
    put(root, 'base.json', `{"${marker}":true}`);
    cli(root, ['audit', ...withBaseline], 2);
    put(root, 'base.json', saved);
    audit(root, 0, withBaseline);
  });
  test('RC11 legacy baseline input preserves scope and refuses reports or scan-only waivers', (root) => {
    put(root, 'CLAUDE.md', '@missing.md\n');
    const codex = put(root, '.codex/config.toml', 'model = "gpt-5"\n');
    cli(root, createBaseline, 0);
    const current = JSON.parse(file(root, 'base.json'));
    const legacy = { ...current, kind: 'agentlens-baseline' };
    const opts = [...withBaseline, '--fail-on', 'warning'];
    const save = (doc) => put(root, 'base.json', json(doc));
    const path = save(legacy);
    const unchanged = audit(root, 0, opts);
    check(unchanged.policy.baseline && unchanged.policy.newFindings === 0 &&
      readFileSync(path, 'utf8') === json(legacy), 'legacy baseline ignored or silently rewritten');
    put(root, 'CLAUDE.local.md', '@another.md\n');
    check(audit(root, 1, opts).policy.newFindings > 0, 'legacy baseline hid a new warning');
    rmSync(codex);
    check(audit(root, 2, opts).policy.coverageRegression, 'legacy baseline lost provider protection');
    put(root, '.codex/config.toml', 'model = "gpt-5"\n');
    rmSync(join(root, 'CLAUDE.local.md'));
    audit(root, 0, opts);
    const historicalReport = { ...unchanged, tool: { name: 'agentlens', version: '0.2.0-rc.1' } };
    const reportSchema = JSON.parse(readFileSync(join(pkg, 'schemas', 'report-v1.json')));
    check(reportSchema.properties.tool.properties.name.enum?.includes(historicalReport.tool.name),
      'archived v1 report identity absent from report schema');
    put(root, `.claude/skills/${marker}/README.md`, 'No manifest');
    const opaque = audit(root, [0, 1]).findings.find((f) => f.binding === 'scan-only');
    check(opaque, 'missing opaque control');
    rmSync(join(root, `.claude/skills/${marker}/README.md`));
    rmdirSync(join(root, `.claude/skills/${marker}`));
    audit(root, 0, opts);
    for (const invalid of [historicalReport, { ...legacy, providers: undefined }, { ...legacy, kind: 'other' },
      { ...legacy, version: 2 }, { ...legacy, providers: ['claude', 'claude'] },
      { ...legacy, fingerprints: [opaque.fingerprint] }]) {
      save(invalid);
      const result = cli(root, ['audit', ...withBaseline, '--fail-on', 'none'], 2);
      check(!result.stdout.trim() && readFileSync(path, 'utf8') === json(invalid),
        'invalid legacy input was used for coverage or rewritten');
    }
  });
  test('RC03 coverage regression overrides disabled finding threshold', (root) => {
    put(root, project, '{}');
    cli(root, createBaseline, 0);
    put(root, project, bad);
    const args = ['audit', ...withBaseline, '--fail-on', 'none'];
    const result = cli(root, args, 2);
    check(/coverage|partial/i.test(result.stdout + result.stderr), 'unexplained coverage failure');
    put(root, project, '{}');
    cli(root, args, 0);
  });
  test('RC03 provider lost despite unchanged complete scope', (root) => {
    put(root, project, '{"model":"sonnet"}');
    const codex = put(root, '.codex/config.toml', 'model = "gpt-5"\n');
    cli(root, createBaseline, 0);
    const saved = JSON.parse(file(root, 'base.json'));
    check(json(saved.providers?.sort()) === json(['claude', 'codex']) &&
      saved.coverage === 'complete-for-declared-scope', 'expected complete two-provider baseline');
    rmSync(codex);
    const args = [...withBaseline, '--fail-on', 'none'];
    const lost = audit(root, 2, args);
    check(lost.coverage.status === saved.coverage && lost.policy.coverageRegression,
      'provider loss was not reported at equal coverage');
    put(root, '.codex/config.toml', 'model = "gpt-5"\n');
    check(!audit(root, 0, args).policy.coverageRegression, 'restored provider did not recover');
  });
  test('RC03/04 opaque skill replacement cannot inherit a gate exception', (root) => {
    const first = join('.claude', 'skills', `${marker}-first`);
    const second = join('.claude', 'skills', `${marker}-second`);
    put(root, join(first, 'README.md'), 'No skill manifest\n');
    const finding = audit(root, [0, 1]).findings.find((f) => f.id === 'AL1004');
    check(finding?.binding === 'scan-only', 'ambiguous missing skill was persistently bound');
    cli(root, createBaseline, 0);
    const saved = JSON.parse(file(root, 'base.json'));
    check(!saved.fingerprints.includes(finding.fingerprint), 'persisted scan-only finding');
    const policy = { schemaVersion: '1.0', failOn: 'warning', suppressions: [
      { fingerprint: finding.fingerprint, reason: 'Synthetic control', expires: '2099-01-01' },
    ] };
    put(root, 'policy.json', json(policy));
    renameSync(join(root, first), join(root, second));
    const changed = audit(root, 1, [...withBaseline, '--fail-on', 'warning']);
    check(changed.findings.some((f) => f.id === 'AL1004' && f.binding === 'scan-only' && f.isNew &&
      !f.suppressed) && changed.policy.newFindings > 0, 'replacement inherited baseline state');
    cli(root, ['audit', '--config', 'policy.json'], 2);
  });
  test('RC03/05 repository-only formats reject personal scope before reading', (root) => {
    const personal = put(home, project, bad);
    try {
      put(root, project, '{}');
      cli(root, createBaseline, 0);
      for (const args of [['--ci'], ['--format', 'sarif'], ['--format', 'baseline', '--out', 'other.json'], withBaseline]) {
        cli(root, ['audit', '--include-user', ...args], 2, { forbidden: [personal] });
      }
      check(!existsSync(join(root, 'other.json')), 'wrote rejected baseline');
    } finally {
      rmSync(personal);
    }
  });

  test('RC04 explicit policy, command precedence and safe scope', (root) => {
    put(root, project, '{"model":"opus"}');
    put(root, local, '{"model":"sonnet"}');
    const opts = ['--config', 'policy.json'];
    const policy = (settings) => put(root, 'policy.json', json({ schemaVersion: '1.0', ...settings }));
    policy({ failOn: 'warning', severities: { AL2001: 'warning' } });
    check(audit(root).findings.some((f) => f.id === 'AL2001' && f.severity === 'info'),
      'implicit policy application');
    check(audit(root, 1, opts).findings.some((f) => f.id === 'AL2001' && f.severity === 'warning'),
      'policy severity not applied');
    audit(root, 0, [...opts, '--fail-on', 'none']);
    cli(root, ['audit', ...opts, '--out', 'policy.json', '--overwrite'], 2);
    policy({ includeUser: true, out: 'unexpected.json' });
    cli(root, ['audit', ...opts], 2, { forbidden: [home] });
    check(!existsSync(join(root, 'unexpected.json')), 'policy expanded output scope');
    policy({ severities: { AL5103: 'info' } });
    cli(root, ['audit', ...opts], 2);
  });
  test('RC04 exact suppression and CI rejection', (root) => {
    put(root, 'CLAUDE.md', '@missing.md\n');
    put(root, 'CLAUDE.local.md', '@another.md\n');
    const pair = audit(root).findings.filter((f) => f.id === 'AL1101');
    check(pair.length === 2 && pair[0].fingerprint !== pair[1].fingerprint, 'need two distinct warnings');
    const opts = ['--config', 'policy.json'];
    put(root, 'policy.json', json({ schemaVersion: '1.0', failOn: 'warning', suppressions: [
      { fingerprint: pair[0].fingerprint, reason: marker, expires: '2099-01-01' },
    ] }));
    const one = audit(root, 1, opts);
    check(one.policy.suppressed === 1 && one.findings.some((f) =>
      f.fingerprint === pair[1].fingerprint && !f.suppressed), 'other warning lost');
    cli(root, ['audit', ...opts, '--ci'], 2);
    const other = one.sources.find((s) => s.id === pair[1].locations[0].source);
    check(['CLAUDE.md', 'CLAUDE.local.md'].includes(other?.path), 'unexpected control source');
    put(root, other.path, 'Repaired\n');
    audit(root, 0, opts);
    audit(root, 1, ['--fail-on', 'warning']);
    put(root, 'policy.json', json({ schemaVersion: '1.0', failOn: 'warning', suppressions: [
      { fingerprint: pair[0].fingerprint, reason: marker, expires: '2001-01-01' },
    ] }));
    const expired = audit(root, 1, opts);
    check(expired.policy.expired === 1 && !expired.policy.suppressed, 'expired suppression stayed active');
  });

  test('RC05 SARIF fixed repository location and private-path omission', (root) => {
    put(root, project, bad);
    put(root, `.agents/skills/${marker}/SKILL.md`, '---\nname: bad\n---\nNo description\n');
    const report = audit(root, 1);
    const syntax = report.findings.find((f) => f.id === 'AL1001');
    const args = ['audit', '--format', 'sarif'];
    const doc = JSON.parse(cli(root, args, 1).stdout);
    check(doc.version === '2.1.0' && doc.runs.length === 1, 'expected a SARIF 2.1.0 run');
    const run = doc.runs[0];
    check(run.tool.driver.name === 'configclue', 'wrong SARIF tool identity');
    const rules = new Set(run.tool.driver.rules.map((r) => r.id));
    check(run.results.every((r) => rules.has(r.ruleId) && r.message.text &&
      ['error', 'warning', 'note', 'none'].includes(r.level)), 'unresolved rule, message or level');
    const badJson = run.results.find((r) => r.ruleId === 'AL1001');
    const loc = badJson?.locations?.[0]?.physicalLocation;
    check(badJson?.level === 'error' && loc?.artifactLocation.uri === project &&
      loc.region.startLine === 1 && loc.region.startColumn === bad.indexOf('?') + 1 &&
      badJson.partialFingerprints?.['configclue/v1'] === syntax.fingerprint,
    'incorrect SARIF location, level or identity');
    const skillError = run.results.find((r) => r.ruleId === 'AL3101');
    check(skillError && !skillError.locations?.length, 'private skill missing or path exposed');
    for (const result of run.results) {
      for (const item of result.locations ?? []) {
        check(item.physicalLocation.artifactLocation.uri === project, 'unexpected or non-repo URI');
      }
    }
    cli(root, [...args, '--out', 'report.sarif'], 1);
    check(json(JSON.parse(file(root, 'report.sarif')).runs[0].results) === json(run.results),
      'SARIF file and stream results differ');
  });

  test('RC06 Unicode, long paths, read-only execution and aliases', (root) => {
    const child = join(`\u6771\u4eac-${marker}`, 'a'.repeat(100), 'b'.repeat(100));
    put(root, join(child, project), bad);
    const before = snapshot(root);
    const report = audit(root, 1, ['--cwd', child], { readOnly: true });
    check(has(report, 'AL1001') && report.scenario.cwdDepth === 3, 'nested file skipped');
    const alias = report.sources.find((s) => s.state === 'invalid')?.path;
    check(alias && !alias.includes('\u6771\u4eac'), 'raw Unicode folder disclosed');
    check(cli(root, ['explain', `source:${alias}`, '--cwd', child], [0, 1], { readOnly: true })
      .stdout.includes('AL1001'), 'displayed alias did not resolve the finding');
    check(before === snapshot(root), 'read-only commands mutated the long-path fixture');
  });
  test('RC06 fresh files and repeated audit agree', (root) => {
    // No snapshot or read before the first audit: opening a fresh Windows file
    // can itself synchronize cached change time with its on-disk metadata.
    for (let i = 0; i < 10; i++) put(root, `.agents/skills/fresh-${i}/SKILL.md`, skill(`fresh-${i}`));
    const first = audit(root, 0, [], { readOnly: true });
    const again = audit(root, 0, [], { readOnly: true });
    for (const report of [first, again]) {
      check(report.coverage.status === 'complete-for-declared-scope' &&
        report.sources.filter((s) => s.kind === 'skill' && s.state === 'read').length === 10 &&
        !has(report, 'AL1004') && !has(report, 'AL5105'), 'fresh skill wrongly skipped as unsafe');
    }
    check(json(first.sources) === json(again.sources) && json(first.findings) === json(again.findings),
      'first and repeat inspection differed');
    put(root, 'fresh.json', 'old');
    cli(root, ['audit', '--format', 'json', '--out', 'fresh.json', '--overwrite'], 0);
    check(JSON.parse(file(root, 'fresh.json')).sources.length === first.sources.length,
      'immediate overwrite missed fresh inputs');
  });
  test('RC06 invalid encoding, deep config and metadata aliases', (root) => {
    put(root, 'AGENTS.md', 'Independent\n');
    for (const content of [Buffer.from([0xff, 0xfe, 0x80]), `{"x":${'['.repeat(64)}0${']'.repeat(64)}}`]) {
      put(root, project, content);
      const report = audit(root, [0, 1]);
      partial(report);
      check(report.sources.some((s) => s.path === 'AGENTS.md' && s.state === 'read'),
        'malformed input hid independent source');
    }
    put(root, project, '{}');
    put(root, '.agents/skills/alias/SKILL.md', '---\nname: &alias sample\ndescription: *alias\n---\n');
    const aliases = audit(root, [0, 1]);
    check(has(aliases, 'AL3101') || has(aliases, 'AL1004'), 'unsupported metadata aliases accepted');
  });
  test('RC06 file size change between metadata and open', (root) => {
    const input = put(root, project, '{}');
    partial(audit(root, [0, 1], [], { changeOnOpen: input }));
    const out = put(root, 'old.txt', 'preserve');
    cli(root, ['audit', '--out', 'old.txt', '--overwrite'], 2, { changeOnOpen: out });
    check(file(root, 'old.txt') === 'preserve ', 'changed destination truncated');
  });
  if (links) {
    test('RC06 hard-linked input and destination', (root) => {
      const input = put(root, project, '{}');
      const alias = join(root, 'alias.txt');
      linkSync(input, alias);
      const before = snapshot(root);
      partial(audit(root, [0, 1], [], { forbidden: [input, alias] }));
      cli(root, ['audit', '--out', 'alias.txt', '--overwrite'], 2);
      check(before === snapshot(root), 'hard link changed');
    });
  }
  if (process.platform !== 'win32') {
    test('RC06 FIFO skipped before opening', (root) => {
      const fifo = join(root, 'CLAUDE.md');
      check(spawnSync('mkfifo', [fifo], { timeout: 5000 }).status === 0, 'cannot create synthetic FIFO');
      partial(audit(root, [0, 1], [], { forbidden: [fifo] }));
      cli(root, ['audit', '--out', 'CLAUDE.md', '--overwrite'], 2, { forbidden: [fifo] });
    });
  } else console.log('RISK RC06 POSIX FIFO requires a Unix host');

  test('RC07 no implicit HTML output or non-HTML share', (root) => {
    put(root, project, '{}');
    const before = snapshot(root);
    cli(root, ['audit', '--format', 'html'], 2);
    cli(root, ['audit', '--format', 'json', '--share', '--out', 'unsafe.json'], 2);
    cli(root, ['audit', '--format', 'html', '--out', project, '--overwrite'], 2);
    check(before === snapshot(root), 'rejected export changed the project');
  });
  for (const command of ['demo', 'audit']) {
    test(`RC07 ${command} standalone HTML and aggregate share`, async (root) => {
      // Deliberately inert text: never put executable input in a rendered fixture.
      const text = `<qa-private data-label="${marker}">"${marker}" & \u202e</qa-private>`;
      put(root, project, json({ model: 'sonnet', env: { API_KEY: text } }));
      put(root, local, '{"model":"opus"}');
      put(root, 'CLAUDE.md', `@missing.md\n${text}\n`);
      put(root, 'AGENTS.md', `Codex ${text}\n`);
      put(root, '.codex/config.toml', 'model = ?');
      put(root, `.agents/skills/${marker}/SKILL.md`, skill('sample'));
      const before = snapshot(root);
      const args = [command, '--format', 'html', '--out'];
      const expected = command === 'demo' ? 0 : 1;
      const files = [];
      for (const share of [false, true]) {
        const name = share ? 'share.html' : 'report.html';
        const options = [...args, name, ...(share ? ['--share'] : [])];
        const result = cli(root, options, expected);
        check(!/<(?:html|main)\b/i.test(result.stdout), 'file export also printed HTML');
        files.push(join(root, name));
        const html = file(root, name);
        check(/<!doctype html>/i.test(html) && /<html\b[^>]*\blang=/i.test(html) &&
          /<main\b/i.test(html) && /<h1\b/i.test(html) && /coverage/i.test(html) &&
          /AL2001/.test(html) && html.includes('ConfigClue'),
        'HTML missing name, document structure, coverage or known finding');
        check(!/qa-private|\u202e|&lt;qa-private|%3cqa-private/i.test(html),
          'fixture content in markup');
        check(!/<(?:iframe|object|embed|base)\b|<(?:script|img|link|source)\b[^>]*\b(?:src|href)\s*=|@import\b/i.test(html),
          'HTML contains external resource dependencies');
        if (share) {
          check(!/<script\b|\b(?:claude|codex)\d+\b|\.claude[\\/]|\.codex[\\/]|\.agents[\\/]|(?:AGENTS|CLAUDE|SKILL)\.md|\b(?:opus|sonnet)\b/i.test(html),
            'shared HTML exposes scripts, per-source data or model values');
        } else {
          check(/settings\.local\.json/i.test(html) && /shadowed/i.test(html) &&
            /selected/i.test(html) && /bytes/i.test(html), 'local report lacks provenance or byte labels');
        }
        cli(root, options, 2);
        check(file(root, name) === html, 'HTML overwrite refusal changed output');
        cli(root, [...options, '--overwrite'], expected);
        check(file(root, name) === html, 'HTML changed after an identical overwrite');
      }
      check(before === snapshot(root, files), 'HTML export changed inputs');
      if (browser) {
        const { browserReports } = await import('./browser.mjs');
        return browserReports(files, check);
      }
    });
  }
  if (!browser) console.log('RISK RC08 rendered checks require --browser; real assistive technology separate');
}
