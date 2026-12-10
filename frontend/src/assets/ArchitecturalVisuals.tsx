import { cn } from '../utils/cn';

interface ArchitecturalVisualProps {
  className?: string;
  label?: string;
}

export function ArchitecturalFacadeIllustration({
  className,
  label = 'Minimalist illuminated modern municipal and residential architecture grid',
}: ArchitecturalVisualProps) {
  return (
    <svg
      viewBox="0 0 800 500"
      fill="none"
      role="img"
      aria-label={label}
      className={cn('h-full w-full', className)}
    >
      <defs>
        <linearGradient
          id="nivaraSky"
          x1="0"
          y1="0"
          x2="800"
          y2="500"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#050706" />
          <stop offset="55%" stopColor="#0B100E" />
          <stop offset="100%" stopColor="#101714" />
        </linearGradient>
        <radialGradient id="nivaraEmeraldGlow" cx="50%" cy="35%" r="55%">
          <stop offset="0%" stopColor="#00E58A" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#00E58A" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="800" height="500" fill="url(#nivaraSky)" />
      <rect width="800" height="500" fill="url(#nivaraEmeraldGlow)" />

      {/* Architectural horizon lines */}
      <line x1="0" y1="410" x2="800" y2="410" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1="0" y1="435" x2="800" y2="435" stroke="rgba(0,229,138,0.14)" strokeWidth="1" />

      {/* Background towers */}
      <rect
        x="85"
        y="185"
        width="120"
        height="225"
        fill="#0B100E"
        stroke="rgba(255,255,255,0.08)"
      />
      <rect
        x="590"
        y="155"
        width="135"
        height="255"
        fill="#0B100E"
        stroke="rgba(255,255,255,0.08)"
      />

      {/* Center modern architectural pavilion */}
      <polygon
        points="220,410 220,165 400,95 580,165 580,410"
        fill="#101714"
        stroke="rgba(255,255,255,0.14)"
        strokeWidth="1.5"
      />
      <polygon
        points="290,410 290,220 400,176 510,220 510,410"
        fill="#151D19"
        stroke="#00E58A"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />

      {/* Glazing mullions */}
      <line x1="400" y1="95" x2="400" y2="410" stroke="rgba(0,229,138,0.28)" strokeWidth="1.2" />
      <line x1="255" y1="260" x2="545" y2="260" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      <line x1="255" y1="315" x2="545" y2="315" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      <line x1="255" y1="365" x2="545" y2="365" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

      {/* Illuminated emerald entrance */}
      <rect
        x="368"
        y="335"
        width="64"
        height="75"
        fill="rgba(0,229,138,0.1)"
        stroke="#00E58A"
        strokeWidth="1.5"
      />
    </svg>
  );
}
