import { apiFetch } from './api';

// Клиент отзывов/рейтингов (бэкенд: /api/v1/tools/{slug}/reviews).

export interface ReviewSummary {
  average: number;
  count: number;
  histogram: Record<string, number>;
}

export interface Review {
  id: string;
  tool_slug: string;
  user_id: string;
  rating: number;
  text: string;
  created_at: string;
  updated_at: string;
}

export interface ReviewListResponse {
  summary: ReviewSummary;
  reviews: Review[];
}

export async function fetchReviews(slug: string): Promise<ReviewListResponse> {
  const res = await apiFetch(`/api/v1/tools/${slug}/reviews`);
  if (!res.ok) throw new Error(`reviews: HTTP ${res.status}`);
  return (await res.json()) as ReviewListResponse;
}

export async function submitReview(
  slug: string,
  input: { rating: number; text: string },
): Promise<Review> {
  const res = await apiFetch(`/api/v1/tools/${slug}/reviews`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`reviews: HTTP ${res.status}`);
  return (await res.json()) as Review;
}
