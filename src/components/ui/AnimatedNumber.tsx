import { animate, useMotionValue, useTransform, motion } from 'framer-motion';
import { useEffect } from 'react';

/** Плавно «докручивающееся» число */
export function AnimatedNumber({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    const c = animate(mv, value, { type: 'spring', stiffness: 90, damping: 20, restDelta: 0.5 });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}
