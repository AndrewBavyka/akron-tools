import type { ComponentType, CSSProperties, ReactNode } from 'react';

/**
 * Минимальный контракт компонента-ссылки, чтобы UI-kit не зависел от конкретного роутера.
 *
 * `apps/web` передаёт сюда `Link` из TanStack Router (его пропсы — надмножество этого
 * интерфейса). Так SPA-навигация остаётся в приложении, а UI-kit — переносимым.
 */
export interface ToolLinkProps {
  to: string;
  children: ReactNode;
  className?: string;
  /** Inline-стили (например, цветной «отсвет» карточки через box-shadow). */
  style?: CSSProperties;
  'aria-label'?: string;
}

export type ToolLinkComponent = ComponentType<ToolLinkProps>;
