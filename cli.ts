import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { SafetyGuard } from './core/safety/guard.ts';
import { AuditTrail } from './core/safety/audit.ts';
import { PlaywrightDriver } from './core/drivers/playwright/index.ts';
import { crawl } from './core/discovery/crawler.ts';
import { buildAppMap } from './core/testcasegen/appMap.ts';
import { synthesize, validateCoverage } from './core/testcasegen/synthesize.ts';
import { toBrowserStackCsv, toMarkdown } from './core/testcasegen/export.ts';

const [target, ...rest] = process.argv.slice(2);
if (!target) {
  console.error('usage: tsx cli.ts <staging-url> [--session role=storage-state.json] [--product "Name"]');
  process.exit(2);
}
const values = (flag: string) => rest.flatMap((a, i) => (a === flag && rest[i + 1] ? [rest[i + 1] as string] : []));
const product = values('--product')[0] ?? 'My Product';

const guard = new SafetyGuard({
  // Only the host you name is reachable. Everything else is denied.
  policy: { stagingHosts: [new URL(target).hostname], prodHosts: [], lookOnlyHosts: [], allowProdReadOnlyGet: false },
  audit: new AuditTrail('.audit/audit.ndjson'),
  rateLimitPerMinute: 120, killSwitchAfter5xx: 5, destructiveApproved: false, runId: `run-${Date.now()}`,
});

const roles = [{ role: 'anonymous', state: '' }, ...values('--session').map((s) => {
  const [role = '', state = ''] = s.split('=');
  if (!existsSync(state)) { console.error(`session file not found: ${state}`); process.exit(2); }
  return { role, state };
})];

const driver = new PlaywrightDriver(guard, 'evidence');
const crawls = [];
for (const { role, state } of roles) {
  const session = await driver.open({ engagement: 'run', persona: role, baseUrl: target, storageStatePath: state || undefined });
  try {
    const result = await crawl(session, guard, { baseUrl: target, startPath: '/', maxPages: 40, maxDepth: 3 });
    console.log(`${role}: ${result.pages.length} pages, ${result.blocked.length} blocked, ${result.skipped.length} skipped`);
    crawls.push(result);
  } finally { await session.close(); }
}

const map = buildAppMap(product, target, crawls);
const cases = synthesize(map);
const coverage = validateCoverage(map, cases);
mkdirSync('output', { recursive: true });
writeFileSync('output/app-map.json', JSON.stringify(map, null, 2));
writeFileSync('output/testcases.md', toMarkdown(map, cases, coverage));
writeFileSync('output/browserstack.csv', toBrowserStackCsv(cases, product));
console.log(`${map.modules.length} modules, ${cases.length} test cases`);
console.log(`coverage: ${coverage.complete ? 'all six directions on every module' : 'INCOMPLETE'}`);
console.log('wrote output/app-map.json, output/testcases.md, output/browserstack.csv');
if (!coverage.complete) process.exit(1);
