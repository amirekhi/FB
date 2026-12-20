"use client";

import * as React from "react";
import Autoplay from "embla-carousel-autoplay";
import { TestimonialCard, type Testimonial } from './TestimonialCard';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";

interface TestimonialsSectionProps {
  testimonials: Testimonial[];
}

export function TestimonialsSection({ testimonials }: TestimonialsSectionProps) {
  const plugin = React.useMemo(
    () => Autoplay({ delay: 4000, stopOnInteraction: true }),
    [],
  );

  if (testimonials.length === 0) {
    return null;
  }

  return (
    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-full max-w-7xl px-8 z-20">
      <Carousel
        plugins={[plugin]}
        className="w-full"
        onMouseEnter={plugin.stop}
        onMouseLeave={plugin.reset}
        opts={{
          align: "start",
          loop: true,
          slidesToScroll: 1,
        }}
      >
        <CarouselContent className="-ms-2 lg:-ms-4 py-2">
          {testimonials.map((testimonial, index) => (
            <CarouselItem 
              key={index} 
              className="ps-2 lg:ps-4 basis-full lg:basis-1/2"
            >
              <TestimonialCard testimonial={testimonial} delay="" />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </div>
  );
}

