import { useEffect } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';

/**
 * Subtle, cozy parallax depth layer behind the main column.
 * Moves gently with scroll and pointer motion while staying completely
 * out of the way of typography and controls.
 */
export function AmbientParallax() {
  const prefersReducedMotion = useReducedMotion();
  const { scrollY } = useScroll();

  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const smoothX = useSpring(pointerX, { stiffness: 45, damping: 24 });
  const smoothY = useSpring(pointerY, { stiffness: 45, damping: 24 });

  // Layered scroll parallax speeds
  const sageY = useTransform(scrollY, [0, 800], [0, -70]);
  const terracottaY = useTransform(scrollY, [0, 800], [0, -120]);
  const ochreY = useTransform(scrollY, [0, 800], [0, -45]);

  // Subtle opposite pointer drifts for depth
  const sagePointerX = useTransform(smoothX, [-1, 1], [-14, 14]);
  const sagePointerY = useTransform(smoothY, [-1, 1], [-10, 10]);
  const terracottaPointerX = useTransform(smoothX, [-1, 1], [18, -18]);
  const terracottaPointerY = useTransform(smoothY, [-1, 1], [12, -12]);

  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') {
        return;
      }
      const normX = (event.clientX / window.innerWidth) * 2 - 1;
      const normY = (event.clientY / window.innerHeight) * 2 - 1;
      pointerX.set(normX);
      pointerY.set(normY);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [prefersReducedMotion, pointerX, pointerY]);

  if (prefersReducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      {/* Top-left sage warmth */}
      <motion.div
        style={{
          y: sageY,
          x: sagePointerX,
          translateY: sagePointerY,
        }}
        className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#E3EDE5]/70 blur-3xl"
      />

      {/* Mid-right terracotta warmth */}
      <motion.div
        style={{
          y: terracottaY,
          x: terracottaPointerX,
          translateY: terracottaPointerY,
        }}
        className="absolute top-[28%] -right-28 h-[380px] w-[380px] rounded-full bg-[#F6E8E2]/75 blur-3xl"
      />

      {/* Lower-left warm ochre paper wash */}
      <motion.div
        style={{ y: ochreY }}
        className="absolute -bottom-32 left-[14%] h-[340px] w-[340px] rounded-full bg-[#F5EEDB]/60 blur-3xl"
      />
    </div>
  );
}
