import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import scenarios from 'components/pages/pricing/backend-scenarios/data/scenarios';
import SEO_DATA from 'constants/seo-data';

import { LAUNCH_RESOURCE_SIZES, SCALE_RESOURCE_SIZES } from './resource-size-select';

const pricingMd = readFileSync(join(process.cwd(), 'public', 'pricing.md'), 'utf8');

const formatUsd = (value) => `$${value.toLocaleString('en-US')}`;

const LAUNCH_DEFAULT = LAUNCH_RESOURCE_SIZES.find(({ id }) => id === 'small');
const SCALE_DEFAULT = SCALE_RESOURCE_SIZES.find(({ id }) => id === 'xlarge');

describe('typical spend quoted outside the hero', () => {
  const launch = formatUsd(LAUNCH_DEFAULT.total);
  const scale = formatUsd(SCALE_DEFAULT.total);

  it('matches the hero defaults in the pricing page title and description', () => {
    expect(SEO_DATA.pricing.title).toContain(`${launch}/Month`);
    expect(SEO_DATA.pricing.description).toMatch(new RegExp(`\\${launch}/month[^;]*on Launch`));
    expect(SEO_DATA.pricing.description).toMatch(new RegExp(`\\${scale}/month[^;]*on Scale`));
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
