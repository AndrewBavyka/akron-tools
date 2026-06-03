import type { ToolManifest } from '../types';

import { jpgToPdfManifest } from './documents/jpg-to-pdf';
import { pdfCompressManifest } from './documents/pdf-compress';
import { pdfMergeManifest } from './documents/pdf-merge';
import { pdfRotateManifest } from './documents/pdf-rotate';
import { pdfSplitManifest } from './documents/pdf-split';
import { pdfToJpgManifest } from './documents/pdf-to-jpg';

/**
 * Агрегатор всех манифестов инструментов.
 *
 * Чтобы добавить инструмент: создай манифест в `manifests/<category>/<slug>.ts`
 * и добавь его сюда. См. `docs/architecture/adding-a-new-tool.md`.
 */
export const allManifests: ToolManifest[] = [
  pdfMergeManifest,
  pdfSplitManifest,
  pdfCompressManifest,
  pdfRotateManifest,
  pdfToJpgManifest,
  jpgToPdfManifest,
];
