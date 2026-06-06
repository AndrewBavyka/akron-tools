import { ToggleButton } from '@heroui/react';
import { Star } from 'lucide-react';

export interface StarRatingProps {
  /** Текущее значение (0–5). Для read-only — среднее (можно дробное). */
  value: number;
  /** Колбэк выбора оценки. Если задан — рейтинг интерактивный (ввод 1–5). */
  onChange?: (value: number) => void;
  /** Только для чтения (показ среднего рейтинга). */
  readOnly?: boolean;
  size?: number;
  /** Доступная подпись для интерактивного режима. */
  label?: string;
}

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * Звёздный рейтинг. В HeroUI v3 нет компонента Rating — по согласованию собран из
 * примитивов: интерактивный режим на `ToggleButton` (React Aria, доступно с клавиатуры),
 * read-only — на иконках `lucide` (с поддержкой дробного среднего через clip).
 */
export function StarRating({
  value,
  onChange,
  readOnly = false,
  size = 20,
  label = 'Оценка',
}: StarRatingProps) {
  if (readOnly || !onChange) {
    return (
      <div className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} из 5`}>
        {STARS.map((star) => {
          // Доля заполнения звезды для дробного среднего (например 4.3).
          const fill = Math.max(0, Math.min(1, value - (star - 1)));
          return (
            <span
              key={star}
              className="relative inline-block"
              style={{ width: size, height: size }}
            >
              <Star size={size} className="text-default-300" aria-hidden={true} />
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star size={size} className="fill-amber-400 text-amber-400" aria-hidden={true} />
              </span>
            </span>
          );
        })}
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      {STARS.map((star) => (
        <ToggleButton
          key={star}
          isIconOnly={true}
          variant="ghost"
          size="sm"
          aria-label={`${star} из 5`}
          isSelected={star <= value}
          onPress={() => onChange(star)}
        >
          <Star
            size={size}
            className={star <= value ? 'fill-amber-400 text-amber-400' : 'text-default-300'}
            aria-hidden={true}
          />
        </ToggleButton>
      ))}
    </div>
  );
}
