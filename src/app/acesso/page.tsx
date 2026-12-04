import { AccessGate } from '@/components/AccessGate';
import { NightSky } from '@/components/NightSky';
import { getOptionalSessionSecret } from '@/lib/env';

export const dynamic = 'force-dynamic';

export default function AcessoPage() {
  const sessionConfigured = Boolean(getOptionalSessionSecret());

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#05060a]">
      <NightSky />
      <AccessGate sessionConfigured={sessionConfigured} />
    </div>
  );
}
