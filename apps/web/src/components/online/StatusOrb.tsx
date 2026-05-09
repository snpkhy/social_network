"use client";

type OrbSize = "xs" | "sm" | "md";

interface StatusOrbProps {
  online: boolean;
  size?: OrbSize;
  /** Wrap in absolute-positioned anchor at bottom-right of the parent (which must be `relative`). */
  anchored?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<OrbSize, string> = {
  xs: "w-2 h-2",
  sm: "w-2.5 h-2.5",
  md: "w-3 h-3",
};

const RING_OFFSETS: Record<OrbSize, string> = {
  xs: "-bottom-0 -right-0",
  sm: "-bottom-0.5 -right-0.5",
  md: "-bottom-0.5 -right-0.5",
};

export default function StatusOrb({
  online,
  size = "sm",
  anchored = false,
  className = "",
}: StatusOrbProps) {
  if (!online) return null;

  const sizeClass = SIZE_CLASSES[size];
  const positionClass = anchored ? `absolute ${RING_OFFSETS[size]}` : "";

  return (
    <span
      aria-hidden
      className={`${positionClass} ${className} block`}
    >
      <span
        className={`relative block ${sizeClass} rounded-full bg-sky-400 ring-2 ring-white shadow-[0_0_6px_rgba(56,189,248,0.55)] animate-breathe`}
      />
    </span>
  );
}
