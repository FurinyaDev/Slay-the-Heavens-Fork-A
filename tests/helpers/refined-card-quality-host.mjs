import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bindCardQuality, cardQualityBindingModule, cardQualityBindingSource } from '../../scripts/card-quality-templates.mjs';

export function bindRefinedCardQuality(output) {
  const templates = JSON.parse(readFileSync(join(output, 'game-ui-templates.json'), 'utf8'));
  // This Host assigns IDs 1–3 to the original actor, group and power ports.
  const indices = Object.fromEntries(templates.map(({ name }, i) => [name, i + 4]));
  const tiers = bindCardQuality(indices, Object.values(indices), templates);
  writeFileSync(join(output, cardQualityBindingModule + '.lua'), cardQualityBindingSource(tiers));
}

export function withRefinedCardQuality(chunk) {
  return `dofile('tests/lua/support/refined_card_quality_host.lua').withGameUI(function()\n${chunk}\nend)`;
}
