import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import scenarios from 'components/pages/pricing/backend-scenarios/data/scenarios';
import formatUsd from 'components/pages/pricing/backend-scenarios/format-usd';
import SEO_DATA from 'constants/seo-data';

import { LAUNCH_RESOURCE_SIZES, SCALE_RESOURCE_SIZES } from './resource-size-select';

const pricingMd = readFileSync(join(process.cwd(), 'public', 'pricing.md'), 'utf8');

const LAUNCH_DEFAULT = LAUNCH_RESOURCE_SIZES.find(({ id }) => id === 'small');
const SCALE_DEFAULT = SCALE_RESOURCE_SIZES.find(({ id }) => id === 'xlarge');

describe('backend estimates quoted outside the hero', () => {
  it('distinguishes example prices from plan fees and quotes both production options', () => {
    const productionLaunch = LAUNCH_RESOURCE_SIZES.find(({ id }) => id === SCALE_DEFAULT.id);
    expect(SEO_DATA.pricing.title).not.toContain('$');
    expect(SEO_DATA.pricing.description).toContain(
      `${formatUsd(LAUNCH_DEFAULT.total)}/month for a side project on Launch`
    );
    expect(SEO_DATA.pricing.description).toContain(
      `${formatUsd(productionLaunch.total)}/month on Launch or ${formatUsd(SCALE_DEFAULT.total)}/month on Scale`
    );
  });

  it('matches the example apps in the pricing.md summary table', () => {
    const rows = [
      ...pricingMd.matchAll(
        /^\| ([^|]+?) +\| \w+ load +\| ([\d,]+) CU-hours +\|[^|]+\| (\$[\d,]+|Not listed) +\| (\$[\d,]+|Not listed) +\|$/gm
      ),
    ];
    expect(rows).toHaveLength(scenarios.length);

    rows.forEach(([, name, cu, launchCell, scaleCell]) => {
      const scenario = scenarios.find((item) => item.name === name);
      expect(scenario).toBeDefined();
      expect(Number(cu.replace(/,/g, ''))).toBe(scenario.cu);
      expect(launchCell).toBe(scenario.launch ? formatUsd(scenario.launch.total) : 'Not listed');
      expect(scaleCell).toBe(scenario.scale ? formatUsd(scenario.scale.total) : 'Not listed');
    });
  });
});
