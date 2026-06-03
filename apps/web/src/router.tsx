import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { lazy } from 'react';

import { CategoryPage } from '@/routes/categories.$slug';
import { FavoritesPage } from '@/routes/favorites';
import { HomePage } from '@/routes/index';
import { NotFound } from '@/routes/not-found';
import { PopularPage } from '@/routes/popular';
import { RootLayout } from '@/routes/__root';
import { ToolPage } from '@/routes/tools/$slug';

// Code-based роутинг (без codegen-плагина) — типобезопасно и достаточно для каркаса.
const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFound,
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const toolRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tools/$slug',
  component: ToolPage,
});

// Заглушки-разделы сайдбара (Coming soon) — пункты кликабельны, навигация не висит.
const popularRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/popular',
  component: PopularPage,
});

const favoritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/favorites',
  component: FavoritesPage,
});

const categoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/categories/$slug',
  component: CategoryPage,
});

// Dev-роут для демонстрации PdfToolTemplate (задача 2.00). НЕ в реестре инструментов.
const PdfToolExample = lazy(() => import('@/tools/_pdf-tool-example'));
const devPdfExampleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dev/pdf-example',
  component: PdfToolExample,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  toolRoute,
  popularRoute,
  favoritesRoute,
  categoryRoute,
  devPdfExampleRoute,
]);

// defaultViewTransition: бесшовные переходы между страницами (вход в инструмент, назад)
// через нативный View Transitions API. Кадры анимации кастомизированы в globals.css,
// при prefers-reduced-motion отключаются (liquid-glass.css).
export const router = createRouter({ routeTree, defaultViewTransition: true });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
