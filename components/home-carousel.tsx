"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export interface CarouselSlideData {
  id: string;
  imageUrl: string;
  title: string;
  paragraph: string;
}

export default function HomeCarousel({
  slides,
}: {
  slides: CarouselSlideData[];
}) {
  const [current, setCurrent] = useState(0);

  const next = useCallback(() => {
    if (slides.length === 0) return;
    setCurrent((c) => (c + 1) % slides.length);
  }, [slides.length]);

  const prev = useCallback(() => {
    if (slides.length === 0) return;
    setCurrent((c) => (c - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(next, 5000);
    return () => clearInterval(timer);
  }, [next, slides.length]);

  return (
    <>
      <div className="relative h-[85vh] min-h-[500px]">
        {slides.map((slide, i) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ${
              i === current ? "opacity-100" : "opacity-0"
            }`}
          >
            <Image
              src={slide.imageUrl}
              alt={slide.title}
              fill
              sizes="100vw"
              priority={i === 0}
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/20" />
            <div className="absolute inset-0 flex items-end">
              <div className="mx-auto w-full max-w-7xl px-6 pb-16 md:px-12 md:pb-24">
                <div className="max-w-2xl">
                  <Badge
                    variant="secondary"
                    className="mb-4 border-white/20 bg-white/10 text-white backdrop-blur-sm"
                  >
                    Welcome
                  </Badge>
                  <h2 className="text-3xl font-bold text-white md:text-5xl md:leading-tight">
                    {slide.title}
                  </h2>
                  <p className="mt-4 max-w-lg text-sm text-gray-300 md:text-base">
                    {slide.paragraph}
                  </p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* Controls */}
      <button
        type="button"
        aria-label="Previous slide"
        onClick={prev}
        className="bg-white/10 hover:bg-white/20 border-white/10 absolute top-1/2 left-4 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-white backdrop-blur-sm transition-all md:left-8"
      >
        <ChevronLeft className="size-5" />
      </button>
      <button
        type="button"
        aria-label="Next slide"
        onClick={next}
        className="bg-white/10 hover:bg-white/20 border-white/10 absolute top-1/2 right-4 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-white backdrop-blur-sm transition-all md:right-8"
      >
        <ChevronRight className="size-5" />
      </button>
      {/* Dots */}
      <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to slide ${i + 1}`}
            onClick={() => setCurrent(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === current
                ? "w-8 bg-white"
                : "w-1.5 bg-white/40 hover:bg-white/60"
            }`}
          />
        ))}
      </div>
    </>
  );
}
