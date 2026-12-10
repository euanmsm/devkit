import { Field } from './Field.jsx';

export default {
  title: 'Components/Field',
  component: Field,
  args: { label: 'Display name', defaultValue: 'Ada Lovelace' },
};

export const Plain = {};

export const WithHint = {
  args: { hint: 'Shown to students on every class page.' },
};
