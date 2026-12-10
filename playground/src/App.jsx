import { Link } from './Link.jsx';
import { usePathname } from './navigation.js';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { matchRoute } from './routes.js';
import styles from './app.module.css';

const NAV = [
  { to: '/home', label: 'Classes', pattern: /^\/(home|classes\/)/ },
  { to: '/settings', label: 'Settings', pattern: /^\/settings$/ },
];

/** The app's frame: the nav bar, then the page the path matches. */
export function App() {
  const pathname = usePathname();
  const match = matchRoute(pathname);
  const Page = match?.route.Page ?? NotFoundPage;
  return (
    <>
      <nav className={styles.nav}>
        <span className={styles.brand}>Playground</span>
        {NAV.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className={item.pattern.test(pathname) ? styles.current : undefined}
          >
            {item.label}
          </Link>
        ))}
        <Link to="/nowhere">A missing page</Link>
      </nav>
      <main>
        <Page params={match?.params ?? {}} />
      </main>
    </>
  );
}
