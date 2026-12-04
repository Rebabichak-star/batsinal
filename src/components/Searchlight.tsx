interface SearchlightProps {
  active?: boolean;
  charging?: boolean;
  chargeProgress?: number;
}

export function Searchlight({
  active = false,
  charging = false,
  chargeProgress = 0,
}: SearchlightProps) {
  const state: 'active' | 'charging' | 'off' = active
    ? 'active'
    : charging
      ? 'charging'
      : 'off';

  const clampedProgress =
    state === 'charging' ? Math.max(0, Math.min(1, chargeProgress)) : 0;

  return (
    <div
      aria-hidden="true"
      data-searchlight-state={state}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Brilho difuso no topo do céu */}
      <div
        className={`absolute left-1/2 top-0 h-[460px] w-[540px] -translate-x-1/2 rounded-full blur-3xl ${
          state === 'charging' ? 'transition-none' : 'transition-opacity duration-700'
        }`}
        style={{
          opacity:
            state === 'active'
              ? 1
              : state === 'charging'
                ? 0.25 + clampedProgress * 0.7
                : 0.22,
          transform:
            state === 'charging'
              ? `scale(${0.85 + clampedProgress * 0.22})`
              : undefined,
          background:
            state === 'active'
              ? 'radial-gradient(circle at 50% 24%, rgba(255, 230, 0, 0.38) 0%, rgba(255, 230, 0, 0.1) 45%, transparent 72%)'
              : state === 'charging'
                ? `radial-gradient(circle at 50% 24%, rgba(255, 230, 0, ${0.18 + clampedProgress * 0.2}) 0%, rgba(255, 230, 0, ${0.04 + clampedProgress * 0.06}) 45%, transparent 72%)`
                : 'radial-gradient(circle at 50% 20%, rgba(255, 230, 0, 0.14) 0%, transparent 65%)',
        }}
      />

      {/* Feixe cônico do holofote subindo do horizonte */}
      <div
        className={`absolute bottom-[-60px] left-1/2 h-[115vh] w-[520px] origin-bottom ${
          state === 'active'
            ? 'animate-beam-sweep opacity-90 transition-opacity duration-700'
            : state === 'charging'
              ? '-translate-x-1/2 transition-none'
              : 'animate-beam-sweep opacity-25 transition-opacity duration-700'
        }`}
        style={{
          clipPath: 'polygon(44% 100%, 56% 100%, 96% 0%, 4% 0%)',
          opacity:
            state === 'charging' ? 0.3 + clampedProgress * 0.62 : undefined,
          transform:
            state === 'charging'
              ? `translateX(-50%) scaleX(${0.62 + clampedProgress * 0.38})`
              : undefined,
          background:
            state === 'active'
              ? 'linear-gradient(to top, rgba(255, 230, 0, 0.44) 0%, rgba(255, 230, 0, 0.2) 45%, rgba(255, 230, 0, 0.04) 85%, transparent 100%)'
              : state === 'charging'
                ? `linear-gradient(to top, rgba(255, 230, 0, ${0.22 + clampedProgress * 0.24}) 0%, rgba(255, 230, 0, ${0.08 + clampedProgress * 0.12}) 48%, transparent 92%)`
                : 'linear-gradient(to top, rgba(255, 230, 0, 0.14) 0%, rgba(255, 230, 0, 0.04) 55%, transparent 90%)',
        }}
      />

      {/* Emblema projetado nas nuvens */}
      <div
        className={`absolute left-1/2 top-10 -translate-x-1/2 ${
          state === 'active'
            ? 'scale-100 opacity-95 transition-all duration-700'
            : state === 'charging'
              ? 'transition-none'
              : 'scale-75 opacity-0 transition-all duration-700'
        }`}
        style={
          state === 'charging'
            ? {
                opacity: 0.15 + clampedProgress * 0.8,
                transform: `translateX(-50%) scale(${0.7 + clampedProgress * 0.3})`,
              }
            : undefined
        }
      >
        <div
          className={`flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#FFE600]/80 bg-[#FFE600]/15 backdrop-blur-xs sm:h-32 sm:w-32 ${
            state === 'active' ? 'animate-sky-disc-pulse' : ''
          }`}
          style={
            state === 'charging'
              ? {
                  boxShadow: `0 0 ${Math.round(18 + clampedProgress * 44)}px rgba(255, 230, 0, ${0.2 + clampedProgress * 0.45})`,
                }
              : undefined
          }
        >
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FFE600]/90 text-[#05060a] shadow-[0_0_30px_rgba(255,230,0,0.75)] sm:h-24 sm:w-24">
            <span className="text-3xl font-black tracking-tighter sm:text-4xl">
              TH
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
