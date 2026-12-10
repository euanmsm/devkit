import { navigate } from './navigation.js';

/**
 * A link that moves within the app without reloading it.
 *
 * @param props - `to`, the path, and any anchor props
 */
export function Link({ to, children, ...props }) {
  const onClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    navigate(to);
  };
  return (
    <a href={to} onClick={onClick} {...props}>
      {children}
    </a>
  );
}
