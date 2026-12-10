import { Button } from '../components/Button.jsx';
import { Card } from '../components/Card.jsx';
import { CLASSES } from '../data.js';
import { navigate } from '../navigation.js';
import styles from './page.module.css';

/** The first page: every class as a card. */
export function HomePage() {
  return (
    <section className={styles.page}>
      <h1 className={styles.heading}>Your classes</h1>
      <div className={styles.grid}>
        {CLASSES.map((each) => (
          <Card
            key={each.id}
            title={each.name}
            footer={
              <Button onClick={() => navigate(`/classes/${each.id}`)}>
                Open
              </Button>
            }
          >
            {each.students} students · {each.teacher}
          </Card>
        ))}
      </div>
    </section>
  );
}
