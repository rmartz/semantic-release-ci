import { readFileSync } from 'node:fs';

import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

/**
 * Guards the npm Dependabot grouping. Dependabot puts a dependency in the first
 * group it matches, and `release-toolchain` has no patterns, so the
 * semantic-release family group only works while it comes first. A reorder, or
 * a broader group added above it, is valid config that would silently split the
 * family across groups again.
 */

type Group = {
  'dependency-type'?: string;
  patterns?: string[];
  'update-types'?: string[];
};
type Update = {
  'package-ecosystem': string;
  groups?: Record<string, Group>;
  ignore?: { 'dependency-name': string }[];
};
type Config = { updates: Update[] };

const config = parse(
  readFileSync(new URL('../.github/dependabot.yml', import.meta.url), 'utf8'),
) as Config;

const npmUpdate = config.updates.find((update) => update['package-ecosystem'] === 'npm');
const npmGroups = npmUpdate?.groups;

describe('npm Dependabot groups', () => {
  const names = Object.keys(npmGroups ?? {});

  it('moves the semantic-release family together at every version-update type', () => {
    // Exact shape: an update-types filter or an exclude-patterns entry would split
    // part of the family back out.
    expect(npmGroups?.['semantic-release']).toEqual({
      'dependency-type': 'production',
      patterns: ['semantic-release', '@semantic-release/*', 'cosmiconfig'],
    });
  });

  it('lists the family first, so no other group can claim its packages', () => {
    expect(names[0]).toBe('semantic-release');
  });

  it('ignores no family member, so no major is held back from the family PR', () => {
    const family = /^(semantic-release|@semantic-release\/.*|cosmiconfig)$/;
    const ignored = (npmUpdate?.ignore ?? []).map((rule) => rule['dependency-name']);
    expect(ignored.filter((name) => family.test(name))).toEqual([]);
  });

  it('keeps release-toolchain to minors and patches, so other majors stay solo', () => {
    expect(npmGroups?.['release-toolchain']?.['update-types']).toEqual(['minor', 'patch']);
  });
});
