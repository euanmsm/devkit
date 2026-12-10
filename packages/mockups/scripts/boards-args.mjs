// ============================================================================
// Boards Arguments
// ============================================================================
//
// Turns one command's words into named values: its positionals by the names
// the command gives them, and its flags, checked against what it accepts.

import { parseArgs } from 'node:util';

/**
 * Parses a command's arguments against its spec.
 *
 * @param spec - The command's positional names and flags
 * @param words - The words after the command's name
 * @returns Each positional and flag by name
 * @throws When a positional is missing or extra, a flag is unknown, or a required flag is absent
 */
export function parseCommandArgs(spec, words) {
  const { values, positionals } = parseWords(spec, words);
  const named = namePositionals(spec.args ?? [], positionals);
  const flags = { ...values };
  for (const name of requiredFlags(spec)) {
    if (flags[name] === undefined) throw new Error(`Give --${name}.`);
  }
  return { ...named, ...flags };
}

/**
 * Reads a `--width` value as a number of pixels or `fit`.
 *
 * @param value - The flag's text, or undefined when it was not given
 * @returns The width, or undefined
 * @throws When the text is neither a whole number nor `fit`
 */
export function parseWidth(value) {
  if (value === undefined || value === 'fit') return value;
  if (!/^\d+$/.test(value)) {
    throw new Error(
      `--width is a whole number of pixels or "fit", not "${value}".`,
    );
  }
  return Number(value);
}

/**
 * Reads a `--height` value as a number of pixels, leaving anything else for the board rules to refuse.
 *
 * @param value - The flag's text, empty to clear it, or undefined when it was not given
 * @returns The height as a number when the text is all digits, else the text
 */
export function parseHeight(value) {
  return value && /^\d+$/.test(value) ? Number(value) : value;
}

// ---- Helpers ----------------------------------------------------------------

/**
 * Runs Node's parser with the spec's flags, rewording its errors.
 *
 * @param spec - The command's spec
 * @param words - The words after the command's name
 * @returns The parsed flags and positionals
 * @throws When Node's parser rejects a flag
 */
function parseWords(spec, words) {
  try {
    return parseArgs({
      args: words,
      options: toParseOptions(spec.options ?? {}),
      allowPositionals: true,
      strict: true,
    });
  } catch (error) {
    throw new Error(error.message.replace(/\. To specify .*$/s, '.'));
  }
}

/**
 * Converts a spec's flags into the options Node's parser takes.
 *
 * @param options - Each flag's name and spec
 * @returns Each flag's name and type
 */
function toParseOptions(options) {
  return Object.fromEntries(
    Object.entries(options).map(([name, { type }]) => [name, { type }]),
  );
}

/**
 * Gives each positional its name, checking the count.
 *
 * @param names - The positional names, an optional one ending in `?`
 * @param positionals - The positional words
 * @returns Each positional by name
 * @throws When a required positional is missing or there are too many
 */
function namePositionals(names, positionals) {
  const required = names.filter((name) => !name.endsWith('?'));
  if (positionals.length < required.length) {
    throw new Error(`Give <${required[positionals.length]}>.`);
  }
  if (positionals.length > names.length) {
    throw new Error(`Unexpected "${positionals[names.length]}".`);
  }
  return Object.fromEntries(
    positionals.map((word, index) => [names[index].replace('?', ''), word]),
  );
}

/**
 * Lists the flags a spec marks as required.
 *
 * @param spec - The command's spec
 * @returns The required flags' names
 */
function requiredFlags(spec) {
  return Object.entries(spec.options ?? {})
    .filter(([, option]) => option.required)
    .map(([name]) => name);
}
