import logoUrl from '../assets/cineconecta-logo.png';

interface LogoProps {
  size?: 'compact' | 'hero';
  className?: string;
}

export function Logo({ size = 'compact', className = '' }: LogoProps) {
  const width = size === 'hero' ? 260 : 156;
  const height = size === 'hero' ? 63 : 38;

  return (
    <img
      src={logoUrl}
      alt="CineConecta"
      width={width}
      height={height}
      className={`logo logo-${size} ${className}`.trim()}
      decoding="async"
      fetchPriority={size === 'hero' ? 'high' : 'auto'}
    />
  );
}
