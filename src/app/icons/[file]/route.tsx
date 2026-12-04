import { ImageResponse } from 'next/og';

import {
  renderAppIcon,
  renderBadgeIcon,
  renderMaskableIcon,
} from '@/lib/icon-art';

export const dynamic = 'force-static';
export const dynamicParams = false;

const ICON_FILES = [
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png',
  'badge-72.png',
  'apple-touch-icon.png',
] as const;

type IconFile = (typeof ICON_FILES)[number];

export function generateStaticParams(): Array<{ file: IconFile }> {
  return ICON_FILES.map((file) => ({ file }));
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;

  switch (file) {
    case 'icon-192.png':
      return new ImageResponse(renderAppIcon(192), {
        width: 192,
        height: 192,
      });
    case 'icon-512.png':
      return new ImageResponse(renderAppIcon(512), {
        width: 512,
        height: 512,
      });
    case 'icon-512-maskable.png':
      return new ImageResponse(renderMaskableIcon(512), {
        width: 512,
        height: 512,
      });
    case 'badge-72.png':
      return new ImageResponse(renderBadgeIcon(72), {
        width: 72,
        height: 72,
      });
    case 'apple-touch-icon.png':
      return new ImageResponse(renderAppIcon(180, { rounded: false }), {
        width: 180,
        height: 180,
      });
    default:
      return new Response('Ícone não encontrado.', { status: 404 });
  }
}
