interface KyBookLogoProps {
  className?: string;
  inverted?: boolean;
}

export function KyBookLogo({ className = 'h-8 w-8', inverted = false }: KyBookLogoProps) {
  const primary = inverted ? '#ffffff' : '#0f172a';
  const accent = inverted ? '#99f6e4' : '#0f766e';

  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="KyBook Logo"
    >
      {/* Left circular accent spine (matching reference arc) */}
      <path
        d="M28 20 A36 36 0 0 0 28 80 L28 20 Z"
        fill={accent}
      />

      {/* Geometric K */}
      <path
        d="M32 22 L32 78 L42 78 L42 54 L52 68 L52 54 L42 50 L52 46 L52 32 L42 46 L42 22 Z"
        fill={primary}
      />
      <path d="M32 45 L49 18 L49 32 L38 50 L49 68 L49 82 L32 55 Z" fill={primary} />

      {/* Geometric B (two stacked curved bowls on the right) */}
      <path
        d="M54 18 L66 18 C79 18 86 24 86 33 C86 40 81 45 74 47 C82 49 88 55 88 64 C88 74 80 82 66 82 L54 82 L54 69 L65 69 C72 69 75 66 75 62 C75 58 72 55 65 55 L54 55 L54 43 L64 43 C70 43 73 40 73 36 C73 32 70 30 64 30 L54 30 Z"
        fill={primary}
      />

      {/* Inner accent bookmark / play-like wedge inside B */}
      <path d="M56 35 L65 38 L56 41 Z" fill={accent} />
      <path d="M56 58 L67 62 L56 66 Z" fill={accent} />
    </svg>
  );
}
