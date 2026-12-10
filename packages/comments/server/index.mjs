// ============================================================================
// Comments Server
// ============================================================================
//
// The Node pieces a server answering the comment overlay needs, such as the
// mockups server: the `.comments/` paths and config, the comments store and
// API, the registry of running servers, the Claude sessions, the event stream,
// the saved options, the repo helpers, and the folders the browser files sit
// in.

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export {
  addComment,
  addressOfCommentsFile,
  boardsFolder,
  deleteComment,
  listOpenComments,
  plainFolder,
  readComments,
  resolveComment,
  updateComment,
} from './comments-store.mjs';
export { answerComments, answerCommentsApi } from './comments-api.mjs';
export {
  COMMENTS_DIR_NAME,
  commentsFolder,
  commentsRoot,
  configFileOf,
  DEFAULT_CONFIG,
  isSourceName,
  listSources,
  localDir,
  optionsFileOf,
  readConfig,
  registryDirOf,
  serverFileOf,
  sourceHint,
} from './comments-root.mjs';
export {
  isRunning,
  liveServers,
  readRegistry,
  registerServer,
  registerWhenListening,
  unregisterServer,
} from './registry.mjs';
export {
  answerSessionsApi,
  listenForComments,
  sendToConnectedSession,
} from './sessions.mjs';
export { openEventStream, sendEvent, writeToClients } from './events.mjs';
export {
  answerOptionsApi,
  DEFAULT_OPTIONS,
  OPTION_CHOICES,
  pinSavedTheme,
  readOptions,
} from './options.mjs';
export { findInitDir, findRepoDir, loadRepoEnv } from './repo.mjs';

/** The overlay's browser files, served at `/_/overlay/`. */
export const overlayDir = fileURLToPath(
  new URL('../overlay/', import.meta.url),
);

/** The shared UI stylesheets and fonts, served at `/_/ui/`; the overlay's CSS imports them as `../ui/`. */
export const uiDir = fileURLToPath(new URL('../ui/', import.meta.url));

/**
 * Finds a file in a package this package depends on, such as a font the UI
 * stylesheets `@import` by its bare name.
 *
 * @param specifier - The bare import, such as `@fontsource/roboto/400.css`
 * @returns The file's absolute path
 * @throws When the package or file can't be found
 */
export function resolveUiImport(specifier) {
  return require.resolve(specifier);
}

// ---- Helpers ----------------------------------------------------------------

const require = createRequire(import.meta.url);
