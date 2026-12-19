import { motion, type HTMLMotionProps } from 'framer-motion';

export const cardIn = {
  initial: { opacity: 0, y: 14, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  transition: { type: 'spring' as const, stiffness: 380, damping: 32 },
};

export function Card({ className = '', delay = 0, children, ...rest }: HTMLMotionProps<'div'> & { delay?: number }) {
  return (
    <motion.div
      {...cardIn}
      transition={{ ...cardIn.transition, delay }}
      className={`glass rounded-[22px] p-4 ${className}`}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between px-1">
      <h2 className="text-[20px] font-bold tracking-tight">{children}</h2>
      {action}
    </div>
  );
}
