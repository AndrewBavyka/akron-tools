import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

// Минимальный i18n для тестов UI-kit (язык фиксируем на `ru` для детерминизма).
// Ключи — подмножество, которого хватает компонентам в тестах.
void i18n.use(initReactI18next).init({
  lng: 'ru',
  fallbackLng: 'ru',
  ns: ['tools', 'navigation'],
  defaultNS: 'tools',
  interpolation: { escapeValue: false },
  resources: {
    ru: {
      tools: {
        beta: 'Бета',
        breadcrumbHome: 'Главная',
        back: 'Назад',
        relatedTools: 'Похожие инструменты',
        dropzone: {
          prompt: 'Перетащите файл сюда или нажмите',
          dropHere: 'Отпустите файл',
          hint: 'До {{size}} МБ. Типы: {{types}}',
          anyType: 'любые',
          inputLabel: 'Выбрать файл',
          uploading: 'Загрузка',
          remove: 'Удалить',
          errors: {
            tooMany: 'Не больше {{count}} файлов',
            badType: 'Допустимые типы: {{types}}',
            tooLarge: 'Файл больше {{size}} МБ',
          },
        },
        progress: { running: 'Обработка…', cancel: 'Отменить' },
        actions: { run: 'Выполнить', clear: 'Очистить', add: 'Добавить файлы' },
        files: {
          count_one: '{{count}} файл',
          count_few: '{{count}} файла',
          count_many: '{{count}} файлов',
          count_other: '{{count}} файла',
        },
        preview: { firstPage: 'Превью первой страницы', unavailable: 'Превью недоступно' },
        result: { title: 'Готово', download: 'Скачать', reset: 'Сбросить' },
        errorBoundary: {
          title: 'Ошибка инструмента',
          description: 'Что-то пошло не так',
          retry: 'Повторить',
        },
        palette: {
          title: 'Поиск инструментов',
          placeholder: 'Найти инструмент…',
          results: 'Результаты',
          empty: 'Ничего не найдено',
        },
      },
      navigation: {
        categories: {
          documents: 'Документы',
          images: 'Изображения',
          video: 'Видео',
          text: 'Текст',
          data: 'Данные',
          design: 'Дизайн',
          ai: 'AI',
        },
      },
    },
  },
});

export default i18n;
