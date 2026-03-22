interface SpinnerProps {
  size?: string;
  color?: string;
  label?: string;
  fullScreen?: boolean;
}

export default function Spinner({
  size = 'h-12 w-12',
  color = 'border-[#51bbfe]',
  label,
  fullScreen = false,
}: SpinnerProps) {
  const spinner = (
    <div className="text-center">
      <div className={`animate-spin rounded-full ${size} border-b-2 ${color} mx-auto`} />
      {label && (
        <p className="mt-4 text-zinc-600 dark:text-zinc-400">{label}</p>
      )}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-100 dark:bg-gray-900">
        {spinner}
      </div>
    );
  }

  return spinner;
}
