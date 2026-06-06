import { StarRating } from '@browserytools/ui';
import { Avatar, Button, Spinner, TextArea, Typography } from '@heroui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useReviews, useSubmitReview } from '@/lib/useReviews';

interface ReviewsSectionProps {
  slug: string;
}

/** Блок отзывов: агрегат рейтинга + гистограмма + форма + список. */
export function ReviewsSection({ slug }: ReviewsSectionProps) {
  const { t } = useTranslation('tools');
  const { data, isLoading } = useReviews(slug);
  const submit = useSubmitReview(slug);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');

  const onSubmit = (): void => {
    if (rating < 1) return;
    submit.mutate(
      { rating, text },
      {
        onSuccess: () => {
          setText('');
        },
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Spinner color="accent" />
      </div>
    );
  }

  const summary = data?.summary ?? { average: 0, count: 0, histogram: {} };
  const reviews = data?.reviews ?? [];

  return (
    <div className="flex flex-col gap-6">
      {/* Агрегат */}
      <div className="flex items-center gap-6">
        <div className="flex flex-col items-center">
          <Typography.Heading level={2} className="text-4xl font-semibold">
            {summary.average.toFixed(1)}
          </Typography.Heading>
          <StarRating value={summary.average} readOnly size={16} />
          <Typography type="body-xs" color="muted">
            {t('reviews.count', { count: summary.count })}
          </Typography>
        </div>
        <div className="flex flex-1 flex-col gap-1">
          {[5, 4, 3, 2, 1].map((star) => {
            const n = summary.histogram[String(star)] ?? 0;
            const pct = summary.count ? (n / summary.count) * 100 : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-xs">
                <span className="w-3 text-muted">{star}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-default-200">
                  <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 text-end text-muted">{n}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Форма отзыва */}
      <div className="flex flex-col gap-3 rounded-large border border-border bg-surface p-4">
        <Typography type="body-sm" className="font-medium">
          {t('reviews.leaveTitle')}
        </Typography>
        <StarRating value={rating} onChange={setRating} label={t('reviews.yourRating')} />
        <TextArea
          aria-label={t('reviews.yourReview')}
          placeholder={t('reviews.placeholder')}
          value={text}
          maxLength={2000}
          rows={3}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex items-center gap-3">
          <Button isDisabled={rating < 1 || submit.isPending} onPress={onSubmit}>
            {submit.isPending ? t('reviews.sending') : t('reviews.submit')}
          </Button>
          {submit.isError ? (
            <Typography type="body-xs" className="text-danger">
              {t('reviews.error')}
            </Typography>
          ) : null}
        </div>
      </div>

      {/* Список отзывов */}
      <div className="flex flex-col gap-4">
        {reviews.length === 0 ? (
          <Typography type="body-sm" color="muted">
            {t('reviews.empty')}
          </Typography>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className="flex gap-3">
              <Avatar size="sm">
                <Avatar.Fallback>{r.user_id.slice(0, 2).toUpperCase()}</Avatar.Fallback>
              </Avatar>
              <div className="flex flex-col gap-1">
                <StarRating value={r.rating} readOnly size={14} />
                {r.text ? <Typography type="body-sm">{r.text}</Typography> : null}
                <Typography type="body-xs" color="muted">
                  {new Date(r.created_at).toLocaleDateString()}
                </Typography>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
