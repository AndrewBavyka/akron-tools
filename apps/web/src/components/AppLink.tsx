import type { ToolLinkProps } from '@browserytools/ui';
import { Link } from '@tanstack/react-router';

/**
 * Адаптер ссылки для UI-kit: реализует контракт `ToolLinkProps` (`to: string`) поверх
 * строго типизированного `Link` из TanStack Router. UI-kit остаётся router-агностичным,
 * а приложение даёт ему SPA-навигацию.
 */
export function AppLink({ to, children, className, ...rest }: ToolLinkProps) {
  return (
    <Link to={to} className={className} {...rest}>
      {children}
    </Link>
  );
}
