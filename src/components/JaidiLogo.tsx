interface JaidiLogoProps {
  className?: string;
  framed?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function JaidiLogo({ className = '', framed = false, size = 'md' }: JaidiLogoProps) {
  const frameSizes = {
    xs: 'w-8 h-8 rounded-lg',
    sm: 'w-9 h-9 rounded-xl',
    md: 'w-12 h-12 rounded-xl',
    lg: 'w-20 h-20 rounded-2xl',
    xl: 'w-28 h-28 rounded-[26px]',
  };

  const imgSizes = {
    xs: 'h-6 w-auto',
    sm: 'h-7 w-auto',
    md: 'h-9 w-auto',
    lg: 'h-16 w-auto',
    xl: 'h-20 w-auto',
  };

  const img = (
    <img
      src="/assets/jl-monogram.png"
      alt="JL monogram"
      draggable={false}
      className={`select-none object-contain invert dark:invert-0 ${
        framed ? imgSizes[size] : className || imgSizes[size]
      }`}
    />
  );

  if (!framed) {
    return img;
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-slate-100 dark:bg-[#04070D] border border-slate-200 dark:border-cyan-400/50 shadow-sm dark:shadow-[0_0_24px_rgba(34,211,238,0.14)] ${frameSizes[size]} ${className}`}
    >
      {img}
    </div>
  );
}
