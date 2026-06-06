/**
 * Категория инструмента — используется для группировки на главной и в сайдбаре.
 * Значения совпадают с ключами в navigation.json (apps/web/src/locales).
 */
export type ToolCategory =
  | 'documents'
  | 'images'
  | 'video'
  | 'audio'
  | 'text'
  | 'data'
  | 'dev'
  | 'design'
  | 'math'
  | 'productivity'
  | 'ai'
  | 'utilities';

/** Строка в двух языках (RU по умолчанию + EN). */
export interface LocalizedString {
  ru: string;
  en: string;
}

/** Операция внутри embedded-приложения — для поиска в портале (ведёт на `${url}${path}`). */
export interface SubTool {
  slug: string;
  path: string;
  names: LocalizedString;
  /** Теги для поиска (оба языка) — напр. ['watermark', 'водяной']. */
  tags?: string[];
}

/**
 * Как портал открывает embedded-инструмент:
 *  - navigate — переход на внешний URL в текущей вкладке;
 *  - newtab   — открытие в новой вкладке;
 *  - iframe   — встраивание через <iframe> на странице портала.
 */
export type OpenMode = 'navigate' | 'newtab' | 'iframe';

/**
 * Общие метаданные инструмента (есть и у embedded, и у internal).
 *
 * ВАЖНО: только сериализуемые метаданные. Реестр приходит из JSON
 * (`/api/v1/registry`), поэтому никаких функций/React-компонентов в манифесте.
 */
export interface ToolBase {
  /** Уникальный slug для URL: `pdf-merge`. */
  slug: string;

  /** Категория для группировки на главной. */
  category: ToolCategory;

  /** Названия (для карточки, breadcrumbs, заголовка страницы). */
  names: LocalizedString;

  /** Короткое описание для карточки. */
  descriptions: LocalizedString;

  /** Длинное описание для страницы инструмента (опционально). */
  longDescriptions?: LocalizedString;

  /** Имя иконки из lucide-react (резолвится в `apps/web/src/lib/icons.ts`). */
  icon: string;

  /** Теги для поиска — в обоих языках. */
  tags: string[];

  /** Скриншоты для детальной страницы (URL'ы, отдаёт API из registry.json). */
  screenshots?: string[];

  /** Beta-функционал — показывается с пометкой. */
  beta?: boolean;

  /** Скрытый — присутствует в реестре, но не показывается на главной/в поиске. */
  hidden?: boolean;

  /** Витрина «Актуальное» (Featured) на главной — один-два инструмента. */
  isFeatured?: boolean;

  /** Секция «Наши любимые инструменты» на главной. */
  isFavorite?: boolean;

  /** Когда добавлен (ISO-дата) — для секции «Новинки месяца». */
  addedAt?: string;
}

/**
 * Embedded-инструмент — внешнее self-hosted приложение (Stirling-PDF и др.)
 * за reverse proxy. Открывается по своему URL (subdomain).
 */
export interface EmbeddedTool extends ToolBase {
  type: 'embedded';
  /** Полный URL инструмента (с subdomain), например `https://pdf.tools.local`. */
  url: string;
  openMode: OpenMode;
  /** Операции внутри приложения — индексируются в поиске портала. */
  subTools?: SubTool[];
}

/**
 * Internal-инструмент — наш компонент на HeroUI внутри портала (calculator,
 * qr-generator и т.п.). В реестре — только метаданные; сам React-компонент
 * резолвится по slug в `apps/web/src/lib/tools.ts` (реестр остаётся сериализуемым).
 */
export interface InternalTool extends ToolBase {
  type: 'internal';
}

/** Манифест инструмента — discriminated union по полю `type`. */
export type ToolManifest = EmbeddedTool | InternalTool;

/** Type guard: embedded-инструмент (есть url/openMode). */
export const isEmbeddedTool = (tool: ToolManifest): tool is EmbeddedTool =>
  tool.type === 'embedded';

/** Type guard: internal-инструмент (компонент в портале). */
export const isInternalTool = (tool: ToolManifest): tool is InternalTool =>
  tool.type === 'internal';
