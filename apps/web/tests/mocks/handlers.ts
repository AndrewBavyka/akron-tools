import { http, HttpResponse } from 'msw';

const API = 'http://localhost:8000';
const STUB_JOB_ID = '00000000-0000-0000-0000-0000000000aa';

export const handlers = [
  http.get(`${API}/auth/me`, () =>
    HttpResponse.json({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'dev@local',
      name: 'Dev User',
      department: 'IT',
    }),
  ),

  http.post(`${API}/api/v1/tools/_demo`, () =>
    HttpResponse.json({ job_id: STUB_JOB_ID, status: 'pending' }),
  ),

  http.get(`${API}/api/v1/jobs/:jobId`, ({ params }) =>
    HttpResponse.json({
      id: params.jobId,
      type: '_demo',
      status: 'success',
      result_key: `_demo/${String(params.jobId)}/file.txt`,
      result_url: `${API}/browserytools-files/_demo/${String(params.jobId)}/file.txt`,
      error: null,
      created_at: '2026-06-03T00:00:00Z',
      completed_at: '2026-06-03T00:00:05Z',
    }),
  ),

  // Аналитика: тесты триггерят события (session_started/page_viewed/...) — мокаем приём.
  http.post(`${API}/api/v1/analytics/events`, () =>
    HttpResponse.json({ accepted: 1 }, { status: 202 }),
  ),
  http.post(`${API}/api/v1/analytics/errors`, () =>
    HttpResponse.json({ accepted: 1 }, { status: 202 }),
  ),
];
