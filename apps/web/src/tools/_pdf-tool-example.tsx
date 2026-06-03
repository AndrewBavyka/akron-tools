import type { ToolManifest } from '@browserytools/tools-registry';
import { PdfToolTemplate, ToolLayout, type OptionsFormProps } from '@browserytools/ui';
import { Switch } from '@heroui/react';

import { AppLink } from '@/components/AppLink';
import { getCategoryColor } from '@/lib/category-colors';
import { env } from '@/lib/env';

/**
 * Демонстрация PdfToolTemplate (задача 2.00). НЕ в реестре инструментов — доступен только
 * по dev-роуту /dev/pdf-example. Бэкенд-сервиса под него нет: показывает только UI-цепочку
 * (dropzone → опции → запуск). Реальные инструменты придут в следующих задачах Phase 2.
 */

// Локальный (не зарегистрированный) манифест — только для демо-страницы.
const DEMO_MANIFEST: ToolManifest = {
  slug: '_pdf-tool-example',
  category: 'documents',
  names: { ru: 'Демо PDF-инструмента', en: 'PDF tool demo' },
  descriptions: {
    ru: 'Демонстрация шаблона PdfToolTemplate (не настоящий инструмент)',
    en: 'PdfToolTemplate demonstration (not a real tool)',
  },
  icon: 'FileText',
  tags: [],
  requiresBackend: true,
  hidden: true,
  addedAt: '2026-06-03',
};

interface DemoOptions extends Record<string, unknown> {
  grayscale: boolean;
}

function DemoOptionsForm({ value, onChange }: OptionsFormProps<DemoOptions>) {
  return (
    <Switch
      isSelected={value.grayscale}
      onChange={(selected) => onChange({ grayscale: selected })}
      aria-label="grayscale"
    >
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      Grayscale (демо-опция)
    </Switch>
  );
}

export default function PdfToolExample() {
  return (
    <ToolLayout
      manifest={DEMO_MANIFEST}
      linkComponent={AppLink}
      getCategoryColor={getCategoryColor}
    >
      <PdfToolTemplate<DemoOptions>
        toolSlug={DEMO_MANIFEST.slug}
        apiBaseUrl={env.VITE_API_URL}
        upload={{ accept: ['.pdf'], maxFiles: 1 }}
        optionsForm={DemoOptionsForm}
        defaultOptions={{ grayscale: false }}
      />
    </ToolLayout>
  );
}
