"use client";

import { useEffect, useRef, useState } from "react";

import { useT } from "@/components/i18n/language-provider";
import { cn } from "@/lib/utils";

type Banner = {
  id: string;
  image_url: string;
  title: string | null;
  link_text: string | null;
};

/**
 * Customer Home banners (decision): swipe with a finger, dots below, NO
 * auto-slide (moving content is hard to read and wastes data on cheap phones).
 *
 * The swiping is plain CSS "scroll-snap" — the browser does the work, no
 * carousel library. JavaScript only lights up the right dot: an
 * IntersectionObserver tells us which banner is mostly on screen.
 */
export function BannerCarousel({ banners }: { banners: Banner[] }) {
  const t = useT();
  const listRef = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const list = listRef.current;
    if (!list || banners.length < 2) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setCurrent(Number((entry.target as HTMLElement).dataset.index));
          }
        }
      },
      { root: list, threshold: 0.6 },
    );
    for (const item of list.children) observer.observe(item);
    return () => observer.disconnect();
  }, [banners.length]);

  function goTo(index: number) {
    const item = listRef.current?.children[index] as HTMLElement | undefined;
    item?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }

  return (
    <section aria-label={t("banner.region")} aria-roledescription="carousel">
      <ul
        ref={listRef}
        className="-mx-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto scroll-smooth px-4 pb-2 [&::-webkit-scrollbar]:hidden"
      >
        {banners.map((banner, index) => (
          <li
            key={banner.id}
            data-index={index}
            aria-roledescription="slide"
            aria-label={t("banner.slide", {
              n: index + 1,
              total: banners.length,
            })}
            className={cn(
              "relative shrink-0 snap-center overflow-hidden rounded-xl border bg-muted",
              banners.length === 1 ? "w-full" : "w-[88%] sm:w-[70%]",
              // Laptop: as wide as the row above (hero + quick buttons),
              // shorter 4:1 shape there (user's choice); more banners →
              // swipe/scroll.
              "md:w-full",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- public Storage URL */}
            <img
              src={banner.image_url}
              alt={banner.title ?? t("banner.alt")}
              loading={index === 0 ? "eager" : "lazy"}
              className="aspect-[2/1] w-full object-cover md:aspect-[4/1]"
            />
            {(banner.title || banner.link_text) && (
              <div className="absolute inset-x-0 bottom-0 bg-black/55 p-2 text-white">
                {banner.title && (
                  <p className="text-sm font-semibold">{banner.title}</p>
                )}
                {banner.link_text && (
                  <p className="text-xs">{banner.link_text}</p>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {banners.length > 1 && (
        <div className="flex justify-center gap-1">
          {banners.map((banner, index) => (
            <button
              key={banner.id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={t("banner.show", { n: index + 1 })}
              aria-current={index === current}
              // 24px tap area around a small dot (easy to hit on a phone).
              className="flex size-6 items-center justify-center"
            >
              <span
                className={cn(
                  "block h-2 rounded-full transition-all",
                  index === current
                    ? "w-5 bg-primary"
                    : "w-2 bg-muted-foreground/40",
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
