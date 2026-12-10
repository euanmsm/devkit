import { Button } from './Button.jsx';

export default {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Save changes' },
};

export const Primary = {};

export const Secondary = { args: { variant: 'secondary', children: 'Cancel' } };

export const Danger = { args: { variant: 'danger', children: 'Delete class' } };
