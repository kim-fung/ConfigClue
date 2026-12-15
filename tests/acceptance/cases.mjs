import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync,
  rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, matchesGlob, relative, resolve, sep } from 'node:path';
import { rcCases } from './rc.mjs';

const json = JSON.stringify;
const model = (name) => json({ model: name });
const skill = (name) => `---\nname: ${name}\ndescription: Synthetic QA skill\n---\nExample only.\n`;
const project = '.claude/settings.json';
const local = '.claude/settings.local.json';
const codex = '.codex/config.toml';
const malformed = '{\n  "model": ?\n}';
const expectedRules = [
  'AL1001', 'AL1002', 'AL1003', 'AL1004', 'AL1101', 'AL1102', 'AL2001', 'AL2003', 'AL2101',
  'AL2102', 'AL2103', 'AL3101', 'AL3102', 'AL3201', 'AL3202', 'AL4101', 'AL5103', 'AL5105',
];
const has = (report, rule) => report.findings.some((f) => f.id === rule);
const sourcePath = (s) => s.path.replaceAll('\\', '/');
const paths = (report) => report.sources.map(sourcePath);
const stable = (report) => json(report, (key, value) =>
  /^(generatedAt|timestamp|startedAt|completedAt|durationMs)$/.test(key) ? undefined : value);

function put(root, file, content) {
  const path = join(root, file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  return path;
}

function snapshot(root, exclude = []) {
  const entries = [];
  function visit(path) {
    if (exclude.includes(path)) return;
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      entries.push(path);
      for (const child of readdirSync(path).sort()) visit(join(path, child));
    } else {
      const value = stat.isSymbolicLink() ? readlinkSync(path)
        : createHash('sha256').update(readFileSync(path)).digest('hex');
      entries.push([path, stat.mode, stat.mtimeMs, value]);
    }
  }
  visit(root);
  return json(entries);
}

export async function runCases({ base, home, marker, manifest, pkg, run, installedDemo, links, privateOutput, check,
  reason, browser }) {
  let count = 0;
  let failures = 0;
  const seen = new Set();
  const catalog = new Set();
  const schema = JSON.parse(readFileSync(join(pkg, 'schemas', 'report-v1.json')));

  function fields(value, spec, label) {
    check(value && spec.required.every((key) => Object.hasOwn(value, key)), `${label}: missing v1 field`);
    if (spec.additionalProperties === false) {
      check(Object.keys(value).every((key) => Object.hasOwn(spec.properties, key)), `${label}: unexpected field`);
    }
  }

  // Use the packaged shape, plus independent checks across records and process exit.
  function contract(report, command, status) {
    fields(report, schema, command);
    fields(report.tool, schema.properties.tool, 'tool');
    check(report.schemaVersion === '1.0' && report.tool.name === 'configclue' &&
      report.tool.version === manifest.version && report.command === command &&
      report.redactionMode === 'default' && report.exitCode === status, 'incorrect report identity or exit');
    if (command === 'rules') {
      check(Array.isArray(report.rules) && report.rules.length, 'missing rules array');
      for (const rule of report.rules) fields(rule, schema.definitions.rule, 'rule');
      return;
    }
    for (const key of ['scenario', 'coverage']) fields(report[key], schema.properties[key], key);
    for (const key of ['adapters', 'sources', 'entries', 'context']) {
      check(Array.isArray(report[key]), `expected ${key} array`);
      for (const item of report[key]) fields(item, schema.properties[key].items, key);
    }
    check(report.adapters.every((a) => a.providerVersion === 'unknown' && a.confidence === 'conditional'),
      'unjustified provider certainty');
    const ids = new Set(report.sources.map((s) => s.id));
    check(ids.size === report.sources.length, 'duplicate source identifier');
    function location(loc) {
      check(loc && ids.has(loc.source) && Number.isInteger(loc.line) && loc.line > 0 &&
        Number.isInteger(loc.column) && loc.column > 0, 'unresolvable or non-one-based location');
    }
    for (const entry of report.entries) {
      check(entry.runtime === 'unknown' && entry.contributions.length, 'runtime claim or missing provenance');
      for (const item of entry.contributions) location(item.location);
    }
    for (const finding of report.findings) {
      fields(finding, schema.definitions.rule, 'finding');
      check(typeof finding.fingerprint === 'string' && finding.fingerprint.length > 0 &&
        expectedRules.includes(finding.id) && finding.locations.length &&
        finding.remediation && finding.docs.length, 'missing fingerprint, location, action or docs');
      finding.locations.forEach(location);
      seen.add(finding.id);
    }
    if (command === 'compare' || command === 'demo' ||
      (command === 'audit' && Object.hasOwn(report, 'comparison'))) {
      check(json(report.comparison.map((c) => c.key).sort()) ===
        json(['hooks', 'instructions', 'mcp', 'model', 'skills']), 'incomplete comparison');
      for (const row of report.comparison) {
        fields(row, schema.properties.comparison.items, 'comparison');
        for (const agent of ['claude', 'codex']) {
          fields(row[agent], schema.definitions.view, agent);
          fields(row[agent].inactive, schema.definitions.view.properties.inactive, 'inactive');
        }
        check([...row.claude.sources, ...row.codex.sources].every((id) => ids.has(id)),
          'unresolvable comparison source');
      }
    } else check(!Object.hasOwn(report, 'comparison'), 'unexpected comparison');
  }

  const cases = [];
  const test = (label, fn) => cases.push({ label, fn });

  function cli(root, args, expected, opts) {
    const result = run(root, args, opts);
    check([expected].flat().includes(result.status), `exit ${result.status}, expected ${expected}`);
    if (result.status === 2 && !args.includes('--strict-coverage')) {
      check(result.stderr.trim(), 'usage/operational error missing from stderr');
    }
    return result;
  }
  function machine(root, args, expected, opts) {
    const result = cli(root, [...args, '--format', 'json'], expected, opts);
    const report = JSON.parse(result.stdout);
    contract(report, args[0], result.status);
    return report;
  }
  const audit = (root, expected = 0, args = [], opts) =>
    machine(root, ['audit', ...args], expected, opts);
  function partial(report) {
    check(report.coverage.status === 'partial', 'expected partial coverage');
  }

  test('AC01/10 both syntax errors, independent source, repair and stable JSON', (root) => {
    const badToml = '# synthetic\nmodel = ?\n';
    put(root, project, malformed);
    put(root, codex, badToml);
    put(root, 'AGENTS.md', 'Independent instructions\n');
    const report = audit(root, 1);
    check(paths(report).some((p) => p.endsWith('AGENTS.md')), 'independent input was dropped');
    partial(report);
    const errors = report.findings.filter((f) => f.id === 'AL1001');
    check(errors.length === 2, `expected two AL1001 findings, got ${errors.length}`);
    for (const [file, data] of [[project, malformed], [codex, badToml]]) {
      const source = report.sources.find((s) => sourcePath(s).endsWith(file));
      const column = data.split('\n')[1].indexOf('?') + 1;
      check(source && errors.some((f) => f.locations.some((loc) => loc.source === source.id &&
        loc.line === 2 && loc.column === column)), `${file} missing location 2:${column}`);
    }
    for (const f of errors) {
      check(f.fingerprint && f.severity === 'error' && f.confidence && f.remediation && f.docs?.length,
        'AL1001 is missing diagnostic evidence');
    }
    check(stable(report) === stable(audit(root, 1)), 'non-clock report drift');
    put(root, project, model('sonnet'));
    check(audit(root, 1).findings.filter((f) => f.id === 'AL1001').length === 1,
      'JSON repair did not clear exactly one finding');
    put(root, codex, 'model = "gpt-5"\n');
    const fixed = audit(root);
    check(!has(fixed, 'AL1001') && fixed.coverage.status !== 'partial', 'repair did not restore coverage');
    return '2:12, 2:9; exits 1 -> 1 -> 0';
  });

  test('AC02/11 model explanation and selectors', (root) => {
    put(root, project, model('sonnet'));
    put(root, local, model('opus'));
    const report = audit(root);
    const shadow = report.findings.find((f) => f.id === 'AL2001');
    check(shadow?.locations.length >= 2, 'model shadow lacks two source locations');
    const explained = machine(root, ['explain', 'setting:model'], 0);
    const scalar = explained.entries.find((e) => e.agent === 'claude' && e.key === 'model');
    for (const [file, value, status] of [[project, 'sonnet', 'shadowed'], [local, 'opus', 'selected']]) {
      const id = explained.sources.find((s) => sourcePath(s).endsWith(file))?.id;
      check(scalar?.contributions.some((item) => item.location.source === id && item.value === value &&
        item.status === status && item.reason && item.location.line === 1 && item.location.column === 2),
      `${file} missing correct value, source, location or status`);
    }
    const text = cli(root, ['explain', 'setting:model'], 0).stdout;
    for (const pattern of [/settings\.local\.json/, /settings\.json/, /opus/i, /sonnet/i,
      /shadow/i, /selected|precedence|higher|overrid/i, /policy|session|unseen/i,
      /https:\/\/(?:code\.claude\.com|docs\.anthropic\.com)\//i]) {
      check(pattern.test(text), `missing explanation evidence ${pattern}`);
    }
    for (const selector of ['AL2001', shadow.fingerprint, `source:${project}`]) {
      const out = cli(root, ['explain', selector], 0).stdout;
      check(/AL2001|settings\.json/.test(out), 'explain selector did not identify the model source');
    }
  });
  test('AC02 malformed higher layer is not a known winner', (root) => {
    put(root, project, model('sonnet'));
    put(root, local, malformed);
    const report = audit(root, 1);
    partial(report);
    check(!report.entries.some((e) => e.key === 'model' &&
      e.contributions.some((c) => c.status === 'selected')), 'selected a model under invalid higher layer');
    const explanation = cli(root, ['explain', 'setting:model'], [0, 1]).stdout;
    check(/unknown|indeterminate|cannot determine/i.test(explanation) &&
      !/selected\s*[:=]\s*sonnet/i.test(explanation), 'known model despite invalid higher layer');
  });

  test('AC03/11 compare providers, then Claude conditional fallback', (root) => {
    put(root, 'CLAUDE.md', 'Claude-specific instructions\n');
    put(root, 'AGENTS.md', 'Codex-specific instructions\n');
    const compare = () => cli(root, ['compare', '--agents', 'claude,codex'], 0).stdout;
    const both = compare();
    const row = machine(root, ['compare', '--agents', 'claude,codex'], 0).comparison
      .find((c) => c.key === 'instructions');
    check(row.sharedFiles === 0 && row.claude.count === 1 && row.codex.count === 1,
      'different instruction roots incorrectly treated as shared');
    for (const pattern of [/CLAUDE\.md/, /AGENTS\.md/, /claude/i, /codex/i, /skill/i, /mcp/i,
      /setting/i, /inferred|conditional|static/i]) {
      check(pattern.test(both), `missing comparison evidence ${pattern}`);
    }
    rmSync(join(root, 'CLAUDE.md'));
    const fallback = compare();
    check(/AGENTS\.md/.test(fallback) && /conditional|inferred/i.test(fallback) &&
      /2\.1\.277/.test(fallback), 'fallback version or uncertainty missing');
  });

  test('AC04 --target is not --cwd; Codex per-directory override preference', (root) => {
    put(root, 'AGENTS.md', 'Root instructions\n');
    put(root, 'sub/AGENTS.md', 'Nested ordinary\n');
    put(root, 'sub/AGENTS.override.md', 'Nested preferred\n');
    put(root, 'sub/example.txt', 'Synthetic target\n');
    const at = (...args) => paths(audit(root, 0, ['--agent', 'codex', ...args]));
    const inChild = (p) => /(?:^|\/)(?:sub|<level:1>)\//.test(p);
    const top = at();
    check(top.some((p) => p.endsWith('AGENTS.md')) && !top.some(inChild),
      'nested source appeared at root');
    check(json(top) === json(at('--target', 'sub/example.txt')), 'target changed cwd selection');
    const nested = at('--cwd', 'sub');
    check(nested.some((p) => inChild(p) && p.endsWith('AGENTS.override.md')) &&
      !nested.some((p) => inChild(p) && p.endsWith('AGENTS.md')), 'nested override did not take precedence');
    put(root, 'sub/AGENTS.override.md', '');
    const blank = audit(root, 0, ['--agent', 'codex', '--cwd', 'sub']);
    check(!paths(blank).some((p) => inChild(p) && p.endsWith('AGENTS.md')) ||
      /conditional|unknown/i.test(json(blank.entries)), 'blank override led to certain fallback');
  });

  test('AC05/11 rule inventory and rule lookup', (root) => {
    const { rules } = machine(root, ['rules'], 0);
    for (const rule of rules) catalog.add(rule.id);
    check(catalog.size === rules.length && json([...catalog].sort()) === json(expectedRules),
      'expected the same 18 public AL rule IDs');
    for (const rule of rules) {
      check(rule.severity && rule.confidence && rule.remediation && rule.docs?.length,
        'rule lacks severity, confidence, remediation or documentation');
    }
    check(/AL1001/.test(cli(root, ['rules', 'AL1001'], 0).stdout), 'single rule lookup failed');
    return `${catalog.size} unique IDs`;
  });
  test('AC05 provider namespace, invalid, duplicate and disabled skills', (root) => {
    put(root, '.claude/skills/sample/SKILL.md', skill('sample'));
    put(root, '.agents/skills/sample/SKILL.md', skill('sample'));
    const valid = audit(root);
    check(!has(valid, 'AL3201') && !has(valid, 'AL3101'), 'cross-provider name collision');
    check(valid.entries.filter((e) => e.key === 'skills' && e.activation === 'on-demand').length === 2,
      'skills not accounted for as on-demand');
    const copy = put(root, '.agents/skills/copy/SKILL.md', skill('sample'));
    put(root, '.agents/skills/bad/SKILL.md', '---\nname: bad\n---\nNo description.\n');
    put(root, '.agents/skills/empty/README.md', 'Not a skill\n');
    const invalid = audit(root, [0, 1]);
    check(has(invalid, 'AL3101') && has(invalid, 'AL3102') && has(invalid, 'AL3201'),
      'invalid, nonportable or duplicate skill not diagnosed');
    check(!paths(invalid).some((p) => p.includes('empty/README.md')), 'discovered a non-skill file');
    const setting = `[[skills.config]]\npath = ${json(copy)}\nenabled = false\n`;
    put(root, codex, setting);
    check(has(audit(root, [0, 1]), 'AL3201'), 'project setting incorrectly disabled a Codex skill');
    const userConfig = put(home, codex, setting);
    try {
      check(has(audit(root, [0, 1], [], { forbidden: [userConfig] }), 'AL3201'),
        'user setting applied without opt-in');
      const disabled = audit(root, [0, 1], ['--include-user']);
      check(disabled.entries.some((e) => e.key === 'skills' &&
        e.contributions.some((item) => item.status === 'disabled')) && !has(disabled, 'AL3201'),
        'user-disabled skill did not leave the active namespace');
    } finally {
      rmSync(userConfig);
    }
  });

  test('AC05 independent positive and repaired rule controls', (root) => {
    const cases = [
      ['AL1002', project, '{"model":[]}', model('opus')],
      ['AL1003', project, '{"model":"opus","model":"sonnet"}', model('opus')],
      ['AL1101', 'CLAUDE.md', '@missing.md\n', 'No imports\n'],
      ['AL1102', 'CLAUDE.md', '@CLAUDE.md\n', 'No imports\n'],
      ['AL2101', 'AGENTS.md', 'x'.repeat(33 * 1024), 'Brief\n'],
      ['AL2102', 'CLAUDE.md', 'x'.repeat(16 * 1024 + 1), 'Brief Claude\n'],
      ['AL2103', 'CLAUDE.local.md', 'Brief Claude\n', 'Different local instructions\n'],
      ['AL3202', '.claude/skills/solo/SKILL.md',
        skill('solo').replace('name:', 'disable-model-invocation: true\nname:'), skill('solo')],
      ['AL4101', '.mcp.json', '{"mcpServers":{"example":42}}', '{"mcpServers":{}}'],
      ['AL5103', project, json({ env: { API_KEY: marker } }), model('opus')],
      ['AL5105', 'CLAUDE.md', '@../external.md\n', 'No imports\n'],
    ];
    const missed = [];
    for (const [id, file, bad, good] of cases) {
      put(root, file, bad);
      const observed = audit(root, [0, 1]);
      put(root, file, good);
      const fixed = audit(root);
      if (!has(observed, id) || has(fixed, id)) missed.push(id);
    }
    check(!missed.length, `missing positive/negative control: ${missed.join(', ')}`);
  });

  test('AC06/07 inert config, unsafe names, errors, text/JSON and file redaction', (root) => {
    const command = `not-a-command-${marker}`;
    const settings = {
      env: { [marker]: marker }, model: marker,
      hooks: { PreToolUse: [{ hooks: [{ type: 'command', command }] }] },
    };
    put(root, project, json(settings));
    put(root, '.mcp.json', json({ mcpServers: { [marker]: { command, args: [marker] },
      remote: { url: `https://example.invalid/${marker}` } } }));
    put(root, 'CLAUDE.md', `@${marker}.md\n${marker}\n`);
    put(root, `.claude/skills/${marker}/SKILL.md`, skill(marker));
    put(root, local, `{"${marker}": ${marker}}`);
    cli(root, ['audit'], 1);
    const report = audit(root, 1);
    check(has(report, 'AL1001'), 'malformed privacy fixture not inspected');
    const verbose = cli(root, ['audit', '--verbose'], [1, 2]);
    if (verbose.status === 2) console.log('RISK AC07 verbose audit not exercised: option rejected');
    const out = join(root, 'report.json');
    cli(root, ['audit', '--format', 'json', '--out', 'report.json'], 1);
    privateOutput(readFileSync(out));
    check(has(JSON.parse(readFileSync(out)), 'AL1001'), 'file report lacks expected diagnosis');
    cli(root, ['audit', '--agent', marker], 2);
    cli(root, ['audit', `absent-${marker}`], 2);
    put(root, local, `{"${marker}": ${marker}_changed}`);
    const fingerprints = (r) => r.findings.filter((f) => f.id === 'AL1001').map((f) => f.fingerprint);
    check(json(fingerprints(report)) === json(fingerprints(audit(root, 1))),
      'fingerprint changed solely with a private value');
  });
  test('AC06/11 deterministic offline demo', (root) => {
    const before = snapshot(root);
    const demo = () => machine(root, ['demo'], [0, 1]);
    const first = demo();
    check(first.findings?.length && stable(first) === stable(demo()), 'empty or unstable demo');
    check(before === snapshot(root), 'demo changed working files');
  });

  test('AC08 home opt-in and path traversal', (root) => {
    const personal = put(home, project, malformed);
    try {
      audit(root, 0, [], { forbidden: [personal] });
      check(has(audit(root, 1, ['--include-user']), 'AL1001'), 'opt-in missed synthetic user config');
      cli(root, ['audit', '--target', '../home/.claude/settings.json'], 2, { forbidden: [personal] });
    } finally {
      rmSync(personal);
    }
  });
  if (links) {
    test('AC08/09 linked input and output parent', (root) => {
      const outside = join(base, 'outside');
      const alias = join(root, '.claude');
      put(outside, 'settings.json', malformed);
      symlinkSync(outside, alias, process.platform === 'win32' ? 'junction' : 'dir');
      const opts = { forbidden: [outside, alias] };
      partial(audit(root, [0, 1], [], opts));
      cli(root, ['audit', '--out', '.claude/report.json'], 2, opts);
      check(!existsSync(join(outside, 'report.json')), 'linked output parent was used');
    });
  } else {
    console.log('RISK AC08/09 links not exercised; --links requires a permitted host');
  }
  test('AC08 exact 512 KiB and oversized file rejected before reading', (root) => {
    const limit = 512 * 1024;
    put(root, project, '{}'.padEnd(limit));
    check(!has(audit(root), 'AL1004'), 'at-limit file skipped');
    const large = put(root, project, '{}'.padEnd(limit + 1));
    const report = audit(root, [0, 1], [], { forbidden: [large] });
    partial(report);
    check(has(report, 'AL1004'), 'oversized file not reported');
  });
  for (const [label, n, size] of [['20 MiB total', 43, 500 * 1024], ['1,000 files', 1001, 128]]) {
    test(`AC08 ${label}`, (root) => {
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? '.agents' : '.claude';
        put(root, `${dir}/skills/s${i}/SKILL.md`, skill(`s${i}`).padEnd(size));
      }
      const result = cli(root, ['audit', '--format', 'json'], [0, 1]);
      partial(JSON.parse(result.stdout));
      check(result.reads > 0 && result.reads <= Math.min(1000, Math.floor(20 * 1024 * 1024 / size)),
        `unexpected distinct file opens: ${result.reads}`);
      return `${result.reads} distinct files opened`;
    });
  }
  test('AC08 1,000 entries under one discovery root', (root) => {
    for (let i = 0; i < 1001; i++) put(root, `.claude/skills/s${i}/SKILL.md`, skill(`s${i}`));
    const result = cli(root, ['audit', '--format', 'json'], [0, 1]);
    partial(JSON.parse(result.stdout));
    check(result.reads <= 1000, 'directory limit exceeded');
  });
  test('AC08 bounded Claude imports, no Codex import expansion', (root) => {
    put(root, 'CLAUDE.md', '@i1.md\n');
    for (let i = 1; i <= 34; i++) put(root, `i${i}.md`, `@i${i + 1}.md\n`);
    const forbidden = [join(root, 'i5.md'), join(root, 'i33.md'), join(root, 'i34.md')];
    const imports = audit(root, [0, 1], ['--agent', 'claude'], { forbidden });
    partial(imports);
    check(imports.sources.filter((s) => s.kind === 'import' && s.state === 'read').length === 4,
      'expected exactly four Claude import hops');
    put(root, 'AGENTS.md', '@i33.md\n');
    audit(root, 0, ['--agent', 'codex'], { forbidden });
  });

  test('AC09 explicit output, overwrite refusal, recovery and input protection', (root) => {
    const file = put(root, project, model('opus'));
    const before = snapshot(root);
    audit(root);
    check(before === snapshot(root), 'audit mutated project');
    const out = join(root, 'report.json');
    const args = ['audit', '--format', 'json', '--out', 'report.json'];
    cli(root, args, 0);
    privateOutput(readFileSync(out));
    check(JSON.parse(readFileSync(out)).schemaVersion === '1.0', 'not a v1 file report');
    writeFileSync(out, 'preserve');
    cli(root, args, 2);
    check(readFileSync(out, 'utf8') === 'preserve', 'unapproved overwrite');
    cli(root, [...args, '--overwrite'], 0);
    privateOutput(readFileSync(out));
    check(JSON.parse(readFileSync(out)).schemaVersion === '1.0', 'overwrite did not recover');
    for (const target of [file, '.claude', 'missing-parent/report.json']) {
      cli(root, ['audit', '--out', target, '--overwrite'], 2);
    }
    check(before === snapshot(root, [out]), 'unrelated files changed');
  });
  test('AC10 empty, partial, strict, thresholds and invalid invocations', (root) => {
    const empty = audit(root);
    check(empty.coverage.status === 'none' && !empty.findings.length, 'empty tree not represented');
    cli(root, ['audit', '--strict-coverage'], 2);
    put(root, project, malformed);
    partial(audit(root, 0, ['--fail-on', 'none']));
    cli(root, ['audit', '--strict-coverage', '--fail-on', 'none'], 2);
    put(root, project, model('sonnet'));
    put(root, 'CLAUDE.md', '@missing.md\n');
    const warning = audit(root, 0, ['--fail-on', 'error']);
    check(warning.findings.some((f) => f.id === 'AL1101' && f.severity === 'warning'),
      'missing import did not produce a warning');
    audit(root, 1, ['--fail-on', 'warning']);
    for (const args of [['unknown'], ['audit', '--format', 'invalid'], ['audit', '--fail-on', 'bad'],
      ['audit', '--agent', 'bad'], ['explain'], ['compare', '--agents', 'bad']]) {
      const result = cli(root, args, 2);
      check(!result.stdout.trim(), 'invalid invocation wrote to stdout');
    }
  });
  test('AC13/RC10 packaged quickstart and repository references', () => {
    const text = readFileSync(join(pkg, 'README.md'), 'utf8');
    check(text.includes('ConfigClue') && text.includes(`configclue-${manifest.version}.tgz`) &&
      /npm install [^\n]*--offline/.test(text) && text.includes('npm exec --offline -- configclue demo') &&
      text.includes('configclue audit') && text.includes('configclue explain'),
    'missing local archive installation or renamed CLI examples');
    const docs = [text, readFileSync(join(pkg, 'SECURITY.md'), 'utf8')];
    for (const doc of docs) {
      check(!/unlicensed|(?:npx|npm install)\s+agentlens\b/i.test(doc), 'obsolete licensing or command');
      for (const [url] of doc.matchAll(/https:\/\/github\.com\/kimttfung\/configclue\b/gi)) {
        check(url === 'https://github.com/kimttfung/ConfigClue', 'repository slug casing drift');
      }
      check(!/github\.com\/kimttfung\/agentlens\b/i.test(doc), 'legacy repository link');
      for (const [, ref] of doc.matchAll(/(?:\]\(|\bsrc=")([^)"\s]+)/g)) {
        if (/^(?:https:|#)/.test(ref)) continue;
        const path = resolve(pkg, ref.split('#')[0]);
        const rel = relative(pkg, path);
        check(!isAbsolute(rel) && !rel.startsWith(`..${sep}`) && existsSync(path) && lstatSync(path).isFile(),
          'missing or external local documentation target');
      }
    }
    check(text.includes('https://github.com/kimttfung/ConfigClue/'), 'canonical source documentation absent');
  });
  test('AC15/RC10 shipped Apache-2.0 license, package scope and offline dependencies', () => {
    const repo = 'https://github.com/kimttfung/ConfigClue';
    check(manifest.repository?.url === `git+${repo}.git` && manifest.homepage === `${repo}#readme` &&
      manifest.bugs?.url === `${repo}/issues`, 'noncanonical repository metadata');
    const top = readdirSync(pkg);
    const allowed = new Set(['README.md', 'SECURITY.md', 'LICENSE', 'LICENSE.md', 'NOTICE', 'package.json',
      'dist', 'docs', 'schemas', 'demo', 'node_modules']);
    check(top.every((file) => allowed.has(file)), 'unexpected top-level package content');
    check(top.includes('README.md') && top.includes('demo') &&
      readdirSync(join(pkg, 'schemas')).some((file) => file.endsWith('.json')), 'missing README/demo/schema');
    const license = (path) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n').trim();
    const shipped = license(join(pkg, 'LICENSE'));
    check(/^Apache License\s+Version 2\.0, January 2004/.test(shipped) &&
      shipped.includes('END OF TERMS AND CONDITIONS') &&
      shipped === license(new URL('../../LICENSE', import.meta.url)),
    'packaged LICENSE does not match the reviewed Apache-2.0 text');
    for (const path of readdirSync(pkg, { recursive: true })) {
      const name = path.replaceAll('\\', '/');
      if (name.startsWith('node_modules/')) continue;
      const stat = lstatSync(join(pkg, path));
      if (stat.isDirectory()) continue;
      check(stat.isFile() && (['package.json', 'README.md', 'SECURITY.md'].includes(name) ||
        manifest.files.some((pattern) => matchesGlob(name, pattern))), 'file outside package allowlist');
    }
    check(!['preinstall', 'install', 'postinstall'].some((key) => manifest.scripts?.[key]),
      'install lifecycle scripts present');
    const deps = Object.entries(manifest.dependencies ?? {});
    check(json(deps.map(([name]) => name).sort()) === json(['jsonc-parser', 'smol-toml', 'yaml']),
      'dependency inventory differs from declared allowlist');
    for (const [name, version] of deps) {
      check(/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version), 'runtime dependency not pinned');
      const installed = JSON.parse(readFileSync(join(pkg, 'node_modules', name, 'package.json')));
      check(installed.version === version, 'bundled runtime version differs from pin');
    }
    return `${deps.length} pinned direct dependencies`;
  });
  test('RC10 installed npm executable, display name and machine identity', (root) => {
    const viaShim = installedDemo();
    contract(viaShim, 'demo', 0);
    check(stable(viaShim) === stable(machine(root, ['demo'], 0)), 'offline npm bin and direct demo differ');
    const help = cli(root, ['--help'], 0).stdout;
    check(help.includes('ConfigClue') && help.includes('configclue <command>'), 'incorrect name or usage in help');
    check(cli(root, ['--version'], 0).stdout.trim() === manifest.version, 'incorrect installed version');
    put(root, project, model('sonnet'));
    put(root, local, model('opus'));
    for (const args of [['audit'], ['explain', 'setting:model'], ['compare', '--agents', 'claude,codex'],
      ['rules', 'AL2001'], ['demo']]) {
      check(help.includes(`configclue ${args[0]}`), `missing ${args[0]} command in help`);
      check(cli(root, args, 0).stdout.includes('ConfigClue'), `missing ${args[0]} display name`);
      machine(root, args, 0);
    }
  });
  test('AC16 redirected text labels and widths', (root) => {
    put(root, project, malformed);
    const widths = [];
    for (const columns of [60, 80, 120, 160]) {
      const text = cli(root, ['audit'], 1, { columns }).stdout;
      check(/AL1001/.test(text) && /error/i.test(text) && /partial/i.test(text), 'missing text labels');
      const sample = [text, cli(root, ['explain', 'AL1001'], [0, 1], { columns }).stdout,
        cli(root, ['compare', '--agents', 'claude,codex'], 1, { columns }).stdout,
        cli(root, ['rules', 'AL1001'], 0, { columns }).stdout,
        cli(root, ['demo'], [0, 1], { columns }).stdout].join('\n');
      const max = Math.max(...sample.trimEnd().split(/\r?\n/).map((line) => [...line].length));
      widths.push(`${columns}:${max}`);
      check(max <= columns, `longest line ${max} at ${columns} columns`);
    }
    return `requested:max ${widths.join(', ')}`;
  });
  rcCases({ test, cli, audit, machine, partial, check, privateOutput, links, browser, marker, home,
    pkg, put, snapshot, skill, has });
  for (const { label, fn } of cases) {
    const root = join(base, `case-${++count}`);
    mkdirSync(join(root, '.git'), { recursive: true });
    try {
      const detail = await fn(root);
      console.log(`PASS ${label}${detail ? `: ${detail}` : ''}`);
    } catch (err) {
      failures++;
      console.error(`FAIL ${label}: ${reason(err)}`);
    }
  }
  const missing = [...catalog].filter((id) => !seen.has(id));
  if (missing.length) {
    console.error(`FAIL AC05 no positive observation of ${missing.join(', ')}`);
    process.exitCode = 1;
  }
  console.log(`Observed ${seen.size} distinct rule IDs. ${count - failures}/${count} case groups passed.`);
  console.log('RISK AC11/13/14/15/16 independent platform, documentation, usability, package and load evidence required.');
  if (failures) process.exitCode = 1;
}
