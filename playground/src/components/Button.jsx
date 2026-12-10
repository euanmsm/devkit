import styles from './button.module.css';

/**
 * A button in one of three looks.
 *
 * @param props - `variant`, `primary`, `secondary` or `danger`, and any button props
 */
export function Button({ variant = 'primary', children, ...props }) {
  return (
    <button
      type="button"
      className={`${styles.root} ${styles[variant]}`}
      {...props}
    >
      {children}
    </button>
  );
}
