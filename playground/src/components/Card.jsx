import styles from './card.module.css';

/**
 * A surface with a title, a body and optional actions.
 *
 * @param props - `title`, `footer` (the actions) and the body as children
 */
export function Card({ title, footer, children }) {
  return (
    <article className={styles.root}>
      {title && <h2 className={styles.title}>{title}</h2>}
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </article>
  );
}
