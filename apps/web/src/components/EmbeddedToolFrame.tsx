interface EmbeddedToolFrameProps {
  /** URL embedded-приложения (subdomain за Traefik). */
  url: string;
  /** Доступное имя iframe для скринридеров. */
  title: string;
}

/**
 * Встраивает embedded-инструмент (openMode=iframe) в страницу портала.
 * Высота — почти весь вьюпорт под шапкой ToolLayout; рамка в стиле карточек портала.
 */
export function EmbeddedToolFrame({ url, title }: EmbeddedToolFrameProps) {
  return (
    <div className="overflow-hidden rounded-large border border-border bg-surface">
      <iframe
        src={url}
        title={title}
        className="h-[calc(100vh-16rem)] w-full"
        // Внутренний контур: разрешаем формы/скрипты/попапы инструмента, без доступа к родителю.
        sandbox="allow-scripts allow-forms allow-popups allow-same-origin allow-downloads"
      />
    </div>
  );
}
