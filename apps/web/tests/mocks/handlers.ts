import { http, HttpResponse } from 'msw';

const API = 'http://localhost:8000';

export const handlers = [
  http.get(`${API}/auth/me`, () =>
    HttpResponse.json({
      id: '00000000-0000-0000-0000-000000000001',
      email: 'dev@local',
      name: 'Dev User',
      department: 'IT',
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
