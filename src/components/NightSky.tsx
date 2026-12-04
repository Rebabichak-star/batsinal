import type { CSSProperties } from 'react';

interface StarSpec {
  id: number;
  left: string;
  top: string;
  size: number;
  duration: string;
  delay: string;
}

const STARS: readonly StarSpec[] = [
  { id: 1, left: '7%', top: '11%', size: 2, duration: '3.6s', delay: '0.2s' },
  { id: 2, left: '15%', top: '24%', size: 1.5, duration: '4.8s', delay: '1.1s' },
  { id: 3, left: '23%', top: '8%', size: 2.5, duration: '4.1s', delay: '0.6s' },
  { id: 4, left: '34%', top: '19%', size: 1.5, duration: '5.2s', delay: '2.0s' },
  { id: 5, left: '44%', top: '7%', size: 2, duration: '3.8s', delay: '0.9s' },
  { id: 6, left: '56%', top: '14%', size: 1.5, duration: '4.4s', delay: '1.7s' },
  { id: 7, left: '67%', top: '9%', size: 2.5, duration: '3.9s', delay: '0.4s' },
  { id: 8, left: '76%', top: '22%', size: 1.5, duration: '5.0s', delay: '2.3s' },
  { id: 9, left: '84%', top: '12%', size: 2, duration: '4.2s', delay: '1.3s' },
  { id: 10, left: '92%', top: '27%', size: 2, duration: '3.5s', delay: '0.7s' },
  { id: 11, left: '11%', top: '39%', size: 1.5, duration: '4.6s', delay: '1.8s' },
  { id: 12, left: '28%', top: '34%', size: 2, duration: '5.4s', delay: '0.5s' },
  { id: 13, left: '63%', top: '31%', size: 1.5, duration: '4.3s', delay: '2.1s' },
  { id: 14, left: '79%', top: '37%', size: 2, duration: '3.7s', delay: '1.4s' },
  { id: 15, left: '90%', top: '44%', size: 1.5, duration: '4.9s', delay: '0.8s' },
  { id: 16, left: '5%', top: '52%', size: 2, duration: '4.5s', delay: '1.5s' },
];

export function NightSky() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05060a]"
    >
      {/* Gradiente noturno de Gotham */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, rgba(28, 36, 66, 0.45) 0%, rgba(10, 13, 24, 0.72) 45%, #05060a 100%)',
        }}
      />

      {/* Neblina / nuvens sutis */}
      <div
        className="animate-cloud-drift absolute -top-24 left-[-10%] right-[-10%] h-72 opacity-30 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 30% 45%, rgba(148, 163, 184, 0.14), transparent 55%), radial-gradient(circle at 72% 40%, rgba(255, 230, 0, 0.06), transparent 52%)',
        }}
      />

      {/* Estrelas */}
      {STARS.map((star) => (
        <span
          key={star.id}
          className="animate-twinkle absolute rounded-full bg-slate-100"
          style={
            {
              left: star.left,
              top: star.top,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--twinkle-duration': star.duration,
              animationDelay: star.delay,
            } as CSSProperties
          }
        />
      ))}

      {/* Silhueta distante da cidade */}
      <svg
        viewBox="0 0 1200 180"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 h-28 w-full text-[#080a11] sm:h-36"
        fill="currentColor"
      >
        <path d="M0,180 L0,126 L38,126 L38,94 L66,94 L66,132 L102,132 L102,72 L134,72 L134,58 L142,58 L142,72 L156,72 L156,118 L194,118 L194,84 L236,84 L236,136 L278,136 L278,64 L318,64 L318,108 L352,108 L352,88 L398,88 L398,140 L446,140 L446,52 L482,52 L482,40 L490,40 L490,52 L510,52 L510,122 L556,122 L556,78 L602,78 L602,112 L646,112 L646,66 L690,66 L690,128 L732,128 L732,90 L776,90 L776,46 L814,46 L814,114 L858,114 L858,76 L906,76 L906,134 L954,134 L954,60 L998,60 L998,102 L1042,102 L1042,82 L1088,82 L1088,126 L1138,126 L1138,92 L1200,92 L1200,180 Z" />
      </svg>
    </div>
  );
}
