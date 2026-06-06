import {
  Calculator,
  CaseSensitive,
  ChefHat,
  Code,
  Combine,
  Database,
  File as FileIcon,
  FileImage,
  Files,
  FileSpreadsheet,
  FileText,
  Headphones,
  Image,
  Images,
  ListChecks,
  Lock,
  Minimize2,
  Network,
  Palette,
  PenTool,
  RotateCw,
  Sparkles,
  SplitSquareVertical,
  Type,
  Video,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

/**
 * Реестр иконок: имя-строка из манифеста (`ToolManifest.icon`) → компонент lucide-react.
 *
 * Иконки добавляем сюда явно (а не динамическим доступом по строке) — так работает
 * tree-shaking и TypeScript ловит опечатки. Добавляя инструмент с новой иконкой,
 * допиши запись здесь.
 */
const ICONS: Record<string, LucideIcon> = {
  // Инструменты
  Combine,
  SplitSquareVertical,
  Minimize2,
  RotateCw,
  FileImage,
  Images,
  // Категории
  FileText,
  Files,
  Image,
  Video,
  Headphones,
  Type,
  CaseSensitive,
  Database,
  Calculator,
  ListChecks,
  Lock,
  Code,
  Palette,
  Sparkles,
  Wrench,
  ChefHat,
  PenTool,
  Network,
  FileSpreadsheet,
};

/** Возвращает иконку по имени; неизвестное имя → дефолтная иконка файла. */
export const resolveIcon = (name: string): LucideIcon => ICONS[name] ?? FileIcon;
