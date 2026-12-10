// ============================================================================
// Skill
// ============================================================================
//
// Writes the package's Claude Code skill into a repo at
// `.claude/skills/mockups/SKILL.md`, and keeps it current. The file's managed
// line names the package version that wrote it. A file without that line has
// been taken over by hand, and is left alone.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Where the skill sits, from the repo's root. */
export const SKILL_PATH = '.claude/skills/mockups/SKILL.md';

/**
 * Writes the skill when it is missing, or rewrites it when it is managed and differs.
 *
 * @param repoDir - The repo's root
 * @returns The file's path from the root, the package version, and `wrote`, `updated`, `current` or `unmanaged`
 */
export function syncSkill(repoDir) {
  const file = join(repoDir, SKILL_PATH);
  const version = packageVersion();
  const wanted = renderSkill(version);
  const result = (outcome) => ({
    path: relative(repoDir, file),
    version,
    outcome,
  });
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, wanted);
    return result('wrote');
  }
  const current = readFileSync(file, 'utf8');
  if (!MANAGED_LINE.test(current)) return result('unmanaged');
  if (current === wanted) return result('current');
  writeFileSync(file, wanted);
  return result('updated');
}

/**
 * Describes what `syncSkill` did in one line.
 *
 * @param result - What `syncSkill` returned
 * @returns The line to print
 */
export function describeSkillSync({ path, version, outcome }) {
  switch (outcome) {
    case 'wrote':
      return `Wrote the mockups skill to ${path}, from @euanmsm/mockups ${version}.`;
    case 'updated':
      return `Updated the mockups skill in ${path} to @euanmsm/mockups ${version}.`;
    case 'current':
      return `The mockups skill in ${path} is current, from @euanmsm/mockups ${version}.`;
    default:
      return `Warning: ${path} has no "Managed by @euanmsm/mockups" line, so it was left alone. Delete it and run mockups skill to get the current one.`;
  }
}

/**
 * Builds the skill's text for a package version.
 *
 * @param version - The package version named on the managed line
 * @returns The `SKILL.md` text
 */
export function renderSkill(version = packageVersion()) {
  return readFileSync(TEMPLATE_FILE, 'utf8').replaceAll('{{version}}', version);
}

// ---- Helpers ----------------------------------------------------------------

const TEMPLATE_FILE = fileURLToPath(
  new URL('../skill/SKILL.md', import.meta.url),
);
const PACKAGE_FILE = fileURLToPath(new URL('../package.json', import.meta.url));

/** The managed line, whatever version it names. */
const MANAGED_LINE = /^<!-- Managed by @euanmsm\/mockups \S+\./m;

/**
 * Reads this package's version.
 *
 * @returns The version in its `package.json`
 */
function packageVersion() {
  return JSON.parse(readFileSync(PACKAGE_FILE, 'utf8')).version;
}
