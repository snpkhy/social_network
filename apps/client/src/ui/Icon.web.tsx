import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import type * as NativeIcon from './Icon';
import type { IconProps } from './Icon';

// На вебі styled() передає в lucide об'єкт замість рядка className
// (`className.trim is not a function`), тому клас — на обгортці, а колір — currentColor.
export function createIcon(As: LucideIcon) {
  function Icon({ className, size = 20 }: IconProps) {
    return (
      <View className={className}>
        <As size={size} color="currentColor" />
      </View>
    );
  }
  Icon.displayName = `Icon(${As.displayName ?? 'lucide'})`;
  return Icon;
}

// tsc бачить лише Icon.tsx, тож сигнатуру звіряємо тут.
({ createIcon }) satisfies typeof NativeIcon;
