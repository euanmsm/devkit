/** @type {import('@storybook/react-vite').StorybookConfig} */
export default {
  stories: ['../src/**/*.stories.jsx'],
  framework: '@storybook/react-vite',
  addons: ['@euanmsm/comments/storybook'],
  core: { disableTelemetry: true },
  // Storybook loads the app's vite.config.js too, for React and the class
  // names. Its comments plugin is the app's, so drop it here: the addon adds
  // Storybook's own.
  viteFinal: (config) => ({
    ...config,
    plugins: (config.plugins ?? [])
      .flat(Infinity)
      .filter((plugin) => plugin?.name !== 'comments:app'),
  }),
};
