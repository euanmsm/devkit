// ============================================================================
// Storybook Addon
// ============================================================================
//
// The preset behind `addons: ['@euanmsm/comments/storybook']`. In Storybook's
// dev server only, never in a build or a Vitest run, it adds the comments Vite
// plugin for the `storybook` source and a preview file whose decorator puts
// the comment overlay on every story.

import { fileURLToPath } from 'node:url';
import { commentsPlugin } from '../server/comments-plugin.mjs';
import { findRepoDir } from '../server/repo.mjs';

/** A story's address, a slash and its id, such as `/components-button--variants`. */
export const STORY_ADDRESS = /^\/[a-z0-9-]+$/;

/** The preview file whose decorator starts the overlay. */
export const PREVIEW_FILE = fileURLToPath(
  new URL('./preview.js', import.meta.url),
);

/**
 * Adds the comments plugin to Storybook's Vite config in the dev server. A
 * story's `fileName` is relative to the folder Storybook runs in, which the
 * plugin turns into a path from the repo's root.
 *
 * @param config - The Vite config Storybook built
 * @param options - Storybook's options, with `configType` and `configDir`
 * @returns The config, with the plugin when comments are on
 */
export async function viteFinal(config, options) {
  if (!commentsOn(options?.configType)) return config;
  const plugin = commentsPlugin({
    source: 'storybook',
    loopbackOnly: true,
    addressPattern: STORY_ADDRESS,
    repoDir: findRepoDir(options?.configDir ?? process.cwd()),
    filesFrom: process.cwd(),
    httpServer: config.server?.ws?.server ?? config.server?.hmr?.server,
  });
  return { ...config, plugins: [...(config.plugins ?? []), plugin] };
}

/**
 * Adds the overlay's preview file in the dev server.
 *
 * @param entries - The preview annotations so far
 * @param options - Storybook's options, with `configType`
 * @returns The entries, with the preview file when comments are on
 */
export async function previewAnnotations(entries = [], options) {
  if (!commentsOn(options?.configType)) return entries;
  return [...entries, PREVIEW_FILE];
}

/**
 * Tells whether stories get the overlay: in the dev server, never in builds or tests.
 *
 * @param configType - Storybook's build type, `DEVELOPMENT` for the dev server
 * @returns True for the dev server outside Vitest
 */
export function commentsOn(configType) {
  return configType === 'DEVELOPMENT' && !process.env.VITEST;
}
