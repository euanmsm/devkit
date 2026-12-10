// ============================================================================
// Boards CLI
// ============================================================================
//
// Picks the command the first word names, parses the rest against it and runs
// it, printing the help or a failure in place of a stack trace.

import { parseCommandArgs } from './boards-args.mjs';
import { COMMANDS } from './boards-commands.mjs';

/**
 * Runs one boards command.
 *
 * @param words - The command-line words after `npm run boards --`
 * @param context - The boards, comments and shells folders, the renderer, and `log` and `error` for output
 * @returns The exit code
 */
export async function runBoardsCli(words, context) {
  const [name, ...rest] = words;
  if (name === undefined || HELP_WORDS.has(name)) {
    context.log(usage());
    return 0;
  }
  const command = COMMANDS[name];
  if (!command) {
    context.error(`Unknown command "${name}". Run with --help for usage.`);
    return 1;
  }
  if (rest.some((word) => HELP_FLAGS.has(word))) {
    context.log(`Usage: ${NPM_COMMAND} ${command.usage}`);
    return 0;
  }
  return runCommand(command, rest, context);
}

// ---- Helpers ----------------------------------------------------------------

const NPM_COMMAND = 'npm run boards --';
const HELP_FLAGS = new Set(['--help', '-h']);
const HELP_WORDS = new Set([...HELP_FLAGS, 'help']);

/**
 * Parses and runs a command, turning a thrown error into a printed failure.
 *
 * @param command - The command's spec
 * @param words - The words after the command's name
 * @param context - The folders, renderer and output
 * @returns The exit code
 */
async function runCommand(command, words, context) {
  let values;
  try {
    values = parseCommandArgs(command, words);
  } catch (error) {
    context.error(`${error.message}\nUsage: ${NPM_COMMAND} ${command.usage}`);
    return 1;
  }
  try {
    await command.run(values, context);
    return 0;
  } catch (error) {
    context.error(describeFailure(error));
    return 1;
  }
}

/**
 * Describes a failure, listing each rule a refused board breaks.
 *
 * @param error - The thrown error
 * @returns The text to print
 */
function describeFailure(error) {
  if (!error.problems?.length) return error.message;
  const rules = error.problems.map((problem) => `  - ${problem}`);
  return ['The board was not saved:', ...rules].join('\n');
}

/**
 * Builds the help text from every command's usage and summary.
 *
 * @returns The usage lines
 */
function usage() {
  const lines = Object.values(COMMANDS).map(
    ({ usage: line, summary }) => `  ${line}\n      ${summary}`,
  );
  return [`Usage: ${NPM_COMMAND} <command>`, '', ...lines].join('\n');
}
