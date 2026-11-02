import { View } from 'react-native';

// Розмитий фоновий «блоб» з вебу. На телефонах Reanimated падає на keyframes
// `blob` (translate() + scale(): "Unknown transform operation"), тож анімацію
// прибираємо; заміна на SVG/Skia — план §3.3.
export function Blob({ className }: { className: string }) {
  const staticClassName = className.replace(
    /\b(animate-blob|animation-delay-\d+)\b/g,
    '',
  );
  return <View className={staticClassName} />;
}
