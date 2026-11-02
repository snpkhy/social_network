import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { Blob } from '../ui/Blob';
import { Gradient } from '../ui/Gradient';

/** Порт apps/web/src/components/auth/AuthLayout.tsx: фон, блоби, колонка max-w-lg. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();

  return (
    <View className="flex-1 relative overflow-hidden">
      <Gradient
        colors={[colors['purple-50'], colors['violet-100']]}
        dir="br"
        className="absolute inset-0"
      />
      <View className="absolute inset-0 overflow-hidden">
        <Blob className="absolute top-0 -left-4 w-72 h-72 bg-purple-300 rounded-full mix-blend-multiply blur-xl opacity-70 animate-blob" />
        <Blob className="absolute top-0 -right-4 w-72 h-72 bg-violet-300 rounded-full mix-blend-multiply blur-xl opacity-70 animate-blob animation-delay-2000" />
        <Blob className="absolute -bottom-8 left-20 w-72 h-72 bg-pink-300 rounded-full mix-blend-multiply blur-xl opacity-70 animate-blob animation-delay-4000" />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerClassName="grow items-center justify-center p-4"
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-lg relative z-10">{children}</View>
      </ScrollView>
    </View>
  );
}
