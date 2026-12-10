import { Button } from '../components/Button.jsx';
import { Card } from '../components/Card.jsx';
import { Field } from '../components/Field.jsx';
import styles from './page.module.css';

/** The user's own settings. */
export function SettingsPage() {
  return (
    <section className={styles.page}>
      <h1 className={styles.heading}>Settings</h1>
      <Card
        title="Profile"
        footer={
          <>
            <Button variant="secondary">Cancel</Button>
            <Button>Save changes</Button>
          </>
        }
      >
        <div className={styles.stack}>
          <Field label="Display name" defaultValue="Ada Lovelace" />
          <Field
            label="Email"
            type="email"
            defaultValue="ada@example.com"
            hint="Where reports are sent."
          />
        </div>
      </Card>
    </section>
  );
}
