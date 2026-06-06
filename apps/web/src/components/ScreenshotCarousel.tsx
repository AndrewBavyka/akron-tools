import { ScrollShadow } from '@heroui/react';

interface ScreenshotCarouselProps {
  screenshots: string[];
  alt: string;
}

/**
 * Горизонтальная лента скриншотов инструмента. В HeroUI v3 нет Carousel — собрана
 * на ScrollShadow + горизонтальном скролле (затемнение краёв подсказывает прокрутку).
 */
export function ScreenshotCarousel({ screenshots, alt }: ScreenshotCarouselProps) {
  if (screenshots.length === 0) return null;
  return (
    <ScrollShadow orientation="horizontal" className="w-full">
      <div className="flex gap-3 pb-2" data-scrollbar="thin">
        {screenshots.map((src, i) => (
          <img
            key={src}
            src={src}
            alt={`${alt} — ${i + 1}`}
            loading="lazy"
            className="h-64 w-auto shrink-0 rounded-large border border-border object-cover"
          />
        ))}
      </div>
    </ScrollShadow>
  );
}
