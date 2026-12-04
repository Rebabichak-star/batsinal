import type { ReactElement } from 'react';

export interface RenderAppIconOptions {
  rounded?: boolean;
}

export function renderAppIcon(
  size: number,
  options: RenderAppIconOptions = {},
): ReactElement {
  const { rounded = true } = options;
  const outerRingSize = Math.round(size * 0.72);
  const innerCircleSize = Math.round(size * 0.56);
  const ringBorder = Math.max(2, Math.round(size * 0.04));
  const fontSize = Math.round(size * 0.31);
  const cornerRadius = rounded ? Math.round(size * 0.2) : 0;

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        backgroundColor: '#05060a',
        backgroundImage:
          'radial-gradient(circle at 50% 48%, rgba(255, 230, 0, 0.38) 0%, rgba(255, 230, 0, 0.14) 38%, rgba(5, 6, 10, 0.96) 76%, #05060a 100%)',
        borderRadius: `${cornerRadius}px`,
        overflow: 'hidden',
      }}
    >
      {/* Feixe diagonal sutil do holofote */}
      <div
        style={{
          position: 'absolute',
          width: `${Math.round(size * 0.9)}px`,
          height: `${Math.round(size * 0.9)}px`,
          display: 'flex',
          borderRadius: '9999px',
          backgroundImage:
            'radial-gradient(circle at 50% 50%, rgba(255, 230, 0, 0.22) 0%, rgba(255, 230, 0, 0.04) 55%, rgba(5, 6, 10, 0) 75%)',
        }}
      />

      {/* Anel externo do Bat-Sinal */}
      <div
        style={{
          width: `${outerRingSize}px`,
          height: `${outerRingSize}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '9999px',
          border: `${ringBorder}px solid #FFE600`,
          backgroundColor: 'rgba(11, 13, 21, 0.92)',
          boxShadow: '0 0 32px rgba(255, 230, 0, 0.55)',
        }}
      >
        {/* Disco interno iluminado */}
        <div
          style={{
            width: `${innerCircleSize}px`,
            height: `${innerCircleSize}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '9999px',
            backgroundImage:
              'radial-gradient(circle at 50% 42%, #FFF37A 0%, #FFE600 58%, #D9B800 100%)',
          }}
        >
          <span
            style={{
              display: 'flex',
              color: '#05060a',
              fontSize: `${fontSize}px`,
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 1,
            }}
          >
            TH
          </span>
        </div>
      </div>
    </div>
  );
}

export function renderMaskableIcon(size: number): ReactElement {
  const safeRingSize = Math.round(size * 0.62);
  const innerCircleSize = Math.round(size * 0.48);
  const ringBorder = Math.max(2, Math.round(size * 0.032));
  const fontSize = Math.round(size * 0.25);

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        backgroundColor: '#05060a',
        backgroundImage:
          'radial-gradient(circle at 50% 50%, rgba(255, 230, 0, 0.3) 0%, rgba(255, 230, 0, 0.08) 42%, #05060a 72%)',
      }}
    >
      <div
        style={{
          width: `${safeRingSize}px`,
          height: `${safeRingSize}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '9999px',
          border: `${ringBorder}px solid #FFE600`,
          backgroundColor: '#090b12',
        }}
      >
        <div
          style={{
            width: `${innerCircleSize}px`,
            height: `${innerCircleSize}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: '9999px',
            backgroundImage:
              'radial-gradient(circle at 50% 42%, #FFF37A 0%, #FFE600 60%, #D9B800 100%)',
          }}
        >
          <span
            style={{
              display: 'flex',
              color: '#05060a',
              fontSize: `${fontSize}px`,
              fontWeight: 900,
              letterSpacing: '-0.05em',
              lineHeight: 1,
            }}
          >
            TH
          </span>
        </div>
      </div>
    </div>
  );
}

export function renderBadgeIcon(size: number): ReactElement {
  const ringSize = Math.round(size * 0.84);
  const ringBorder = Math.max(3, Math.round(size * 0.09));
  const fontSize = Math.round(size * 0.38);

  return (
    <div
      style={{
        width: `${size}px`,
        height: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'transparent',
      }}
    >
      <div
        style={{
          width: `${ringSize}px`,
          height: `${ringSize}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '9999px',
          border: `${ringBorder}px solid #FFFFFF`,
          backgroundColor: 'transparent',
        }}
      >
        <span
          style={{
            display: 'flex',
            color: '#FFFFFF',
            fontSize: `${fontSize}px`,
            fontWeight: 900,
            letterSpacing: '-0.05em',
            lineHeight: 1,
          }}
        >
          TH
        </span>
      </div>
    </div>
  );
}
