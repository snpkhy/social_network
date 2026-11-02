import type { LucideIcon } from 'lucide-react-native';
import { styled } from 'nativewind';

export interface IconProps {
  className?: string;
  size?: number;
}

/**
 * lucide-іконка з кольором з `text-*` класу (на вебі — currentColor).
 * Викликати на рівні модуля, не в рендері:
 *   import ArrowLeft from 'lucide-react-native/icons/arrow-left';
 *   const ArrowLeftIcon = createIcon(ArrowLeft);
 */
export function createIcon(As: LucideIcon) {
  const Styled = styled(As, {
    className: { target: false, nativeStyleMapping: { color: true } },
  });
  function Icon({ className, size = 20 }: IconProps) {
    return <Styled className={className} size={size} />;
  }
  Icon.displayName = `Icon(${As.displayName ?? 'lucide'})`;
  return Icon;
}
