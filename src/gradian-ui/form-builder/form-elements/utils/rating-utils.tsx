import React from 'react';
import { Star } from 'lucide-react';

interface RenderRatingStarsProps {
  rating: number;
  maxRating?: number;
}

/**
 * Render rating stars
 */
export const renderRatingStars = ({ rating, maxRating = 5 }: RenderRatingStarsProps): React.ReactNode => {
  return Array.from({ length: maxRating }, (_, i) => (
    <Star
      key={i}
      className={`h-4 w-4 ${
        i < Math.floor(rating) ? 'text-yellow-400 fill-current' : 'text-slate-300'
      }`}
    />
  ));
};
