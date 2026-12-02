// Every rule file in agent/config/ must pass the vault's setRule checks on the deployed profiles, or `npm run set-rule`
// with it reverts with RuleLooserThanProfile. Deploy.s.sol uses the demo minimum wait unless DEMO_WAITS=false.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { RuleConfig } from '../src/chain/setup.ts';
import { getAsset, loadProfiles, looserThanProfile } from '../src/profiles.ts';

const configDir = new URL('../config/', import.meta.url);
const ruleFiles = readdirSync(configDir).filter((file) => /^rule\..*\.json$/.test(file));

test('there are rule files to check', () => {
  assert.ok(ruleFiles.length >= 2, ruleFiles.join(', '));
});

for (const file of ruleFiles) {
  test(`${file} is no looser than the deployed profiles`, () => {
    const profiles = loadProfiles();
    const config = JSON.parse(readFileSync(new URL(file, configDir), 'utf8')) as RuleConfig;
    const demoWait = profiles.demoOverrides.minWaitSec;
    for (const asset of config.assets) {
      const profile = getAsset(profiles, asset.asset);
      const deployed = { ...profile, minWaitSec: demoWait ?? profile.minWaitSec };
      assert.deepEqual(looserThanProfile(deployed, asset), [], `${file}: ${asset.asset}`);
      assert.ok((asset.stopLossBps ?? 0) <= profiles.maxStopLossBps, `${file}: ${asset.asset} stop-loss above ${profiles.maxStopLossBps}`);
      assert.ok(asset.trendThresholdBps <= asset.spikeCapBps && asset.minWaitSec <= asset.maxWindowSec, `${file}: ${asset.asset}`);
    }
    assert.ok(config.buyAmountUsdc > 0 && config.buyAmountUsdc <= config.maxPerTradeUsdc, `${file}: buy amount`);
    assert.ok(config.assets.reduce((sum, a) => sum + a.budgetShareBps, 0) <= 10_000, `${file}: budget shares`);
  });
}
