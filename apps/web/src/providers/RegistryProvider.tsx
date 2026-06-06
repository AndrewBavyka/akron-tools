import {
  getAllTools,
  getCategoriesWithCounts,
  getFavoriteTools,
  getFeaturedTools,
  getRecentTools,
  getToolBySlug,
  getToolsByCategory,
  searchTools,
  type CategoryCount,
  type SearchResult,
  type ToolCategory,
  type ToolManifest,
} from '@browserytools/tools-registry';
import { useQuery } from '@tanstack/react-query';
import { createContext, use, useMemo, type ReactNode } from 'react';

import { fetchRegistry } from '@/lib/registry';

interface RegistryContextValue {
  tools: ToolManifest[];
  isLoading: boolean;
  isError: boolean;
}

const RegistryContext = createContext<RegistryContextValue | null>(null);

/**
 * Загружает реестр инструментов из `/api/v1/registry` (TanStack Query) и раздаёт
 * его через контекст. Селекторы реестра — чистые функции над массивом tools;
 * хуки ниже оборачивают их, чтобы компоненты не таскали массив руками.
 */
export function RegistryProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['registry'],
    queryFn: fetchRegistry,
    staleTime: 5 * 60 * 1000,
  });

  const value = useMemo<RegistryContextValue>(
    () => ({ tools: data ?? [], isLoading, isError }),
    [data, isLoading, isError],
  );

  return <RegistryContext value={value}>{children}</RegistryContext>;
}

function useRegistry(): RegistryContextValue {
  const ctx = use(RegistryContext);
  if (!ctx) throw new Error('useRegistry must be used within RegistryProvider');
  return ctx;
}

/** Состояние загрузки реестра (для скелетонов/ошибок на страницах). */
export function useRegistryStatus(): { isLoading: boolean; isError: boolean } {
  const { isLoading, isError } = useRegistry();
  return { isLoading, isError };
}

/** Все видимые инструменты. */
export function useTools(): ToolManifest[] {
  const { tools } = useRegistry();
  return useMemo(() => getAllTools(tools), [tools]);
}

/** Инструмент по slug (включая скрытые). */
export function useToolBySlug(slug: string): ToolManifest | undefined {
  const { tools } = useRegistry();
  return useMemo(() => getToolBySlug(tools, slug), [tools, slug]);
}

/** Видимые инструменты категории. */
export function useToolsByCategory(category: ToolCategory): ToolManifest[] {
  const { tools } = useRegistry();
  return useMemo(() => getToolsByCategory(tools, category), [tools, category]);
}

/** Категории с количеством инструментов. */
export function useCategories(): CategoryCount[] {
  const { tools } = useRegistry();
  return useMemo(() => getCategoriesWithCounts(tools), [tools]);
}

/** Инструменты витрины «Актуальное». */
export function useFeatured(): ToolManifest[] {
  const { tools } = useRegistry();
  return useMemo(() => getFeaturedTools(tools), [tools]);
}

/** Инструменты секции «Наши любимые». */
export function useFavorites(): ToolManifest[] {
  const { tools } = useRegistry();
  return useMemo(() => getFavoriteTools(tools), [tools]);
}

/** Инструменты «Новинки месяца». */
export function useRecent(days = 30): ToolManifest[] {
  const { tools } = useRegistry();
  return useMemo(() => getRecentTools(tools, days), [tools, days]);
}

/** Поиск по реестру (включая subTools embedded-приложений). */
export function useSearch(query: string): SearchResult[] {
  const { tools } = useRegistry();
  return useMemo(() => searchTools(tools, query), [tools, query]);
}
