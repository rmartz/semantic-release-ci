import { readFileSync } from 'node:fs';

import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

/**
 * Guards the npm Dependabot grouping. Dependabot puts a dependency in the first
 * group it matches, and `release-toolchain` has no patterns, so the
 * semantic-release family group only works while it comes first. A reorder is
 * valid config that would silently split the family's majors again.
 */

type Group = {
  'dependency-type'?: string;
  patterns?: string[];
  'update-types'?: string[];
};
type Update = { 'package-ecosystem': string; groups?: Record<string, Group> };
type Config = { updates: Update[] };

const config = parse(
  readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8'),
) as Config;

const npmGroups = config.updates.find((update) => update['package-ecosystem'] === 'npm')?.groups;

describe('npm Dependabot groups', () => {
  const names = Object.keys(npmGroups ?? {});

  it('moves the semantic-release family together at every update type', () => {
    const family = npmGroups?.['semantic-release'];
    expect(family?.['dependency-type']).toBe('production');
    expect(family?.patterns).toEqual(['semantic-release', '@semantic-release/*']);
    expect(family?.['update-types']).toBeUndefined();
  });

  it('lists the family before the catch-all release-toolchain group', () => {
    expect(names.indexOf('semantic-release')).toBeGreaterThan(-1);
    expect(names.indexOf('semantic-release')).toBeLessThan(names.indexOf('release-toolchain'));
  });

  it('keeps release-toolchain to minors and patches, so other majors stay solo', () => {
    expect(npmGroups?.['release-toolchain']?.['update-types']).toEqual(['minor', 'patch']);
  });
});
