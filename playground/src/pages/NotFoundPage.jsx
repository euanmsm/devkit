import { Link } from '../Link.jsx';
import styles from './page.module.css';

/** Any path no route matches. The comment bar hides here. */
export function NotFoundPage() {
  return (
    <section className={styles.page}>
      <h1 className={styles.heading}>Nothing here</h1>
      <Link to="/home">Back to your classes</Link>
    </section>
  );
}
