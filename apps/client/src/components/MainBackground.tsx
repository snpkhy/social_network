import { colors } from '../theme/colors';
import { Blob } from '../ui/Blob';
import { Gradient } from '../ui/Gradient';

/** Фон головного екрана вебу (`home/page.tsx`): градієнт і три блоби. */
export function MainBackground() {
  return (
    <>
      <Gradient
        colors={[colors['purple-200'], colors['pink-100'], colors['blue-200']]}
        dir="br"
        className="absolute inset-0"
      />
      <Blob className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply blur-3xl opacity-60 animate-blob" />
      <Blob className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply blur-3xl opacity-60 animate-blob animation-delay-2000" />
      <Blob className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply blur-3xl opacity-60 animate-blob animation-delay-4000" />
    </>
  );
}
