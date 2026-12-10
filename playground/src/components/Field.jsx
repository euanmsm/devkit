import { useId } from 'react';
import styles from './field.module.css';

/**
 * A labelled text input with an optional hint below it.
 *
 * @param props - `label`, `hint` and any input props
 */
export function Field({ label, hint, ...props }) {
  const id = useId();
  return (
    <div className={styles.root}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input id={id} className={styles.input} {...props} />
      {hint && <span className={styles.hint}>{hint}</span>}
    </div>
  );
}
