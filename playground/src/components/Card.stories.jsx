import { Button } from './Button.jsx';
import { Card } from './Card.jsx';

export default {
  title: 'Components/Card',
  component: Card,
  args: {
    title: 'Year 9 Maths',
    children: '28 students · Mr Okafor',
  },
};

export const Plain = {};

export const WithActions = {
  args: {
    footer: (
      <>
        <Button variant="secondary">Archive</Button>
        <Button>Open</Button>
      </>
    ),
  },
};
