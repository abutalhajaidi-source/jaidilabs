interface JaidiLogoProps {
  className?: string;
  framed?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function JaidiLogo({ className = '', framed = false, size = 'md' }: JaidiLogoProps) {
  const frameSizes = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-11 h-11 rounded-xl',
    lg: 'w-20 h-20 rounded-2xl',
    xl: 'w-28 h-28 rounded-[26px]',
  };

  const svgSizes = {
    sm: 'w-5 h-5',
    md: 'w-6 h-6',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  };

  const mark = (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={framed ? svgSizes[size] : className || svgSizes[size]}
      aria-label="JAIDI LABS monogram"
    >
      {/* Interlocking geometric JL monogram matching reference identity */}
      <path
        d="M27 25H54V33H46V59L33 73L16 55L26 45L33 52V33H27V25Z"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinejoin="miter"
        strokeMiterlimit="10"
      />
      <path
        d="M54 25H63V58L48 75L84 75L78 65H57L63 58"
        stroke="currentColor"
        strokeWidth="5.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      <path
        d="M35 33L52 17V33"
        stroke="currentColor"
        strokeWidth="4.6"
        strokeLinejoin="miter"
      />
    </svg>
  );

  if (!framed) {
    return mark;
  }

  return (
    <div
      className={`relative flex items-center justify-center bg-[#04070D] border border-cyan-400/70 text-white shadow-[0_0_28px_rgba(34,211,238,0.18)] ${frameSizes[size]} ${className}`}
    >
      {mark}
    </div>
  );
}
