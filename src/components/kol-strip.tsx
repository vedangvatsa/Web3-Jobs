import { LogoStrip } from '@/components/logo-strip';

export function KolStrip() {
  const logos = [
    { name: 'Vitalik Buterin', src: 'https://unavatar.io/x/VitalikButerin', maxHeight: 28 },
    { name: 'Cobie', src: 'https://unavatar.io/x/cobie', maxHeight: 28 },
    { name: 'ZachXBT', src: 'https://unavatar.io/x/zachxbt', maxHeight: 28 },
    { name: 'Stani Kulechov', src: 'https://unavatar.io/x/StaniKulechov', maxHeight: 28 },
    { name: 'Nic Carter', src: 'https://unavatar.io/x/nic__carter', maxHeight: 28 },
    { name: 'Hsaka', src: 'https://unavatar.io/x/HsakaTrades', maxHeight: 28 },
  ];

  return <LogoStrip title="KOLs featured include:" logos={logos} />;
}