import { Card, Typography } from '@heroui/react';
import type { ReactNode } from 'react';

interface ToolSidebarProps {
  title?: ReactNode;
  children: ReactNode;
}

/** Опциональный сайдбар настроек инструмента. Визуал — HeroUI Card. */
export function ToolSidebar({ title, children }: ToolSidebarProps) {
  return (
    <Card>
      {title ? (
        <Card.Header>
          <Card.Title>
            <Typography type="body" className="font-medium">
              {title}
            </Typography>
          </Card.Title>
        </Card.Header>
      ) : null}
      <Card.Content className="space-y-4">{children}</Card.Content>
    </Card>
  );
}
