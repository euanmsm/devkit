import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { resolvePage } from './routes.js';
import './styles/tokens.css';
import './styles/base.css';

if (location.pathname === '/') history.replaceState(null, '', '/home');

createRoot(document.getElementById('root')).render(<App />);

// The comment bar, in the dev server only: the dynamic import keeps it out of builds.
if (import.meta.env.DEV) {
  void import('@euanmsm/comments/app').then(({ startPageComments }) =>
    startPageComments({ resolvePage }),
  );
}
