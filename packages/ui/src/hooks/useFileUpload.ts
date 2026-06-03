/** Ответ API на старт инструмента: создан job. */
export interface SubmitResponse {
  job_id: string;
  status: string;
}

/** Грузит файлы инструменту через multipart `POST /api/v1/tools/{slug}`. */
export const uploadFiles = async (
  apiBaseUrl: string,
  toolSlug: string,
  files: File[],
  options?: Record<string, unknown>,
): Promise<SubmitResponse> => {
  const form = new FormData();
  for (const file of files) {
    form.append('file', file);
  }
  if (options) {
    form.append('options', JSON.stringify(options));
  }

  const url = new URL(`/api/v1/tools/${toolSlug}`, apiBaseUrl);
  const response = await fetch(url, { method: 'POST', body: form });

  if (!response.ok) {
    throw new Error(`upload failed: ${String(response.status)}`);
  }
  return (await response.json()) as SubmitResponse;
};
