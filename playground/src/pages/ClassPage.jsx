import { Button } from '../components/Button.jsx';
import { Card } from '../components/Card.jsx';
import { Field } from '../components/Field.jsx';
import { CLASSES } from '../data.js';
import { Link } from '../Link.jsx';
import styles from './page.module.css';

/**
 * One class, at `/classes/[classId]`.
 *
 * @param props - `params.classId`, from the path
 */
export function ClassPage({ params }) {
  const found = CLASSES.find((each) => each.id === params.classId);
  if (!found) {
    return (
      <section className={styles.page}>
        <h1 className={styles.heading}>No class “{params.classId}”</h1>
        <Link to="/home">Back to your classes</Link>
      </section>
    );
  }
  return (
    <section className={styles.page}>
      <Link to="/home">← Your classes</Link>
      <h1 className={styles.heading}>{found.name}</h1>
      <Card
        title="Details"
        footer={
          <>
            <Button variant="danger">Delete class</Button>
            <Button>Save</Button>
          </>
        }
      >
        <div className={styles.stack}>
          <Field label="Class name" defaultValue={found.name} />
          <Field
            label="Teacher"
            defaultValue={found.teacher}
            hint="The teacher sees this class on their home page."
          />
        </div>
      </Card>
    </section>
  );
}
