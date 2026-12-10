import { readableClassNames } from '@euanmsm/comments/class-names';
import { commentsPlugin } from '@euanmsm/comments/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), commentsPlugin({ loopbackOnly: true })],
  css: {
    modules: {
      // `button__primary` for src/components/, `page__heading__1a2b3` elsewhere.
      generateScopedName: readableClassNames({
        componentsDir: 'src/components',
      }),
    },
  },
  server: { port: Number(process.env.APP_PORT) || 5180, strictPort: true },
});
