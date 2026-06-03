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
  | 'ai';

/** Строка в двух языках (RU по умолчанию + EN). */
export interface LocalizedString {
  ru: string;
  en: string;
}

/**
 * Манифест инструмента — единственный источник метаданных.
 *
 * ВАЖНО: здесь только метаданные. Никакой бизнес-логики, импортов React/компонентов
 * и обращений к рантайму — манифест должен оставаться сериализуемым описанием.
 */
export interface ToolManifest {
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

  /** Нужен ли бэкенд для работы инструмента. */
  requiresBackend: boolean;

  /** Beta-функционал — показывается с пометкой. */
  beta?: boolean;

  /** Скрытый — присутствует в реестре, но не показывается на главной/в поиске. */
  hidden?: boolean;

  /** Витрина «Актуальное» (Featured) на главной — один-два инструмента. */
  isFeatured?: boolean;

  /** Секция «Наши любимые инструменты» на главной. */
  isFavorite?: boolean;

  /**
   * Когда добавлен (ISO-дата) — для секции «Новинки месяца».
   * Отдельного `releasedAt` не вводим: для «новизны» используется именно эта дата.
   */
  addedAt: string;
}
