import { View } from 'react-native';
import type * as NativeBlob from './Blob';

/** Розмитий фоновий «блоб»; на вебі анімація `animate-blob` працює як CSS. */
export function Blob({ className }: { className: string }) {
  return <View className={className} />;
}

// tsc бачить лише Blob.tsx, тож сигнатуру звіряємо тут.
({ Blob }) satisfies typeof NativeBlob;
