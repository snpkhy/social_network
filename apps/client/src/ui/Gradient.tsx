import { LinearGradient } from 'expo-linear-gradient';
import { styled } from 'nativewind';
import type { ReactNode } from 'react';

const StyledLinearGradient = styled(LinearGradient, { className: 'style' });

type Point = { x: number; y: number };
const DIRS = {
  r: { start: { x: 0, y: 0 }, end: { x: 1, y: 0 } },
  b: { start: { x: 0, y: 0 }, end: { x: 0, y: 1 } },
  br: { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
  tr: { start: { x: 0, y: 1 }, end: { x: 1, y: 0 } },
} satisfies Record<string, { start: Point; end: Point }>;

export type GradientDir = keyof typeof DIRS;

/**
 * Замість веб-класів `bg-linear-to-{dir} from-… via-… to-…`.
 * Кольори — hex з `colors` (src/theme/colors.ts).
 */
export function Gradient({
  colors,
  dir = 'r',
  className,
  children,
}: {
  colors: readonly [string, string, ...string[]];
  dir?: GradientDir;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <StyledLinearGradient colors={colors} {...DIRS[dir]} className={className}>
      {children}
    </StyledLinearGradient>
  );
}
