'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { TextShimmerWave } from './text-shimmer-wave';
import { cn } from '@/lib/utils';

type TextSwitcherProps = {
  texts: string | string[];
  className?: string;
  switchInterval?: number;
  /** Delay before the first message change (defaults to switchInterval). */
  initialSwitchDelay?: number;
  transitionDuration?: number;
  shimmerDuration?: number;
  as?: React.ElementType;
  /** Keep first message visible on first paint; still animates shimmer and later switches. */
  immediate?: boolean;
};

export function TextSwitcher({
  texts,
  className,
  switchInterval = 3000,
  initialSwitchDelay,
  transitionDuration = 0.5,
  shimmerDuration = 1,
  as: Component = 'p',
  immediate = false,
}: TextSwitcherProps) {
  // Normalize texts to array
  const textsArray = Array.isArray(texts) ? texts : texts ? [texts] : [];
  
  // If only one text, just display it without switching
  const shouldSwitch = textsArray.length > 1;
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    if (!shouldSwitch) return;

    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleNext = (delay: number) => {
      timeoutId = setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % textsArray.length);
        scheduleNext(switchInterval);
      }, delay);
    };

    scheduleNext(initialSwitchDelay ?? switchInterval);

    return () => clearTimeout(timeoutId);
  }, [textsArray.length, switchInterval, initialSwitchDelay, shouldSwitch]);

  // If empty array, return null
  if (textsArray.length === 0) {
    return null;
  }

  const currentText = textsArray[currentIndex];

  return (
    <div className="relative inline-block">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={
            immediate && !hasMounted
              ? false
              : { opacity: 0, y: 20 }
          }
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: transitionDuration }}
          className="inline-block"
        >
          <TextShimmerWave
            as={Component}
            duration={shimmerDuration}
            className={className}
            startImmediately={immediate}
          >
            {currentText}
          </TextShimmerWave>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

