import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';

import { CategoryPage } from '@/routes/categories.$slug';
import { FavoritesPage } from '@/routes/favorites';
import { HomePage } from '@/routes/index';
import { NotFound } from '@/routes/not-found';
import { PopularPage } from '@/routes/popular';
import { RootLayout } from '@/routes/__root';
import { ToolPage } from '@/routes/tools/$slug';
import { ToolRunPage } from '@/routes/tools/$slug.run';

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

// Запуск embedded-инструмента (iframe), с переключателем «во весь экран».
const toolRunRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tools/$slug/run',
  component: ToolRunPage,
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

const routeTree = rootRoute.addChildren([
  indexRoute,
  toolRoute,
  toolRunRoute,
  popularRoute,
  favoritesRoute,
  categoryRoute,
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
