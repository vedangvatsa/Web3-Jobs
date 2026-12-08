import { LogoStrip } from '@/components/logo-strip';

export function InvestorsStrip() {
  const logos = [
    { name: 'Paradigm', src: '/logo/investors/paradigm.svg', maxHeight: 21 },
    { name: 'Pantera Capital', src: '/logo/investors/pantera.png', maxHeight: 15 },
    { name: 'Electric Capital', src: '/logo/investors/electric-capital.svg', maxHeight: 13 },
    { name: 'Coinbase Ventures', src: '/logo/job/coinbase.webp', maxHeight: 24 },
    { name: 'Binance Labs', src: '/logo/job/binance.webp', maxHeight: 20 },
    { name: 'Circle', src: '/logo/companies/circle.png', maxHeight: 21 },
  ];

  return <LogoStrip title="Investors featured include:" logos={logos} />;
}
