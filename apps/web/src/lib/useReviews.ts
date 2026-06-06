import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchReviews, submitReview, type ReviewListResponse } from './reviews';

/** Отзывы + агрегат рейтинга инструмента. */
export function useReviews(slug: string) {
  return useQuery<ReviewListResponse>({
    queryKey: ['reviews', slug],
    queryFn: () => fetchReviews(slug),
  });
}

/** Отправка/обновление своего отзыва с инвалидацией списка. */
export function useSubmitReview(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { rating: number; text: string }) => submitReview(slug, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews', slug] });
    },
  });
}
