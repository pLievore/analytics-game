import type { Metadata, Viewport } from 'next';
import { Nunito, Press_Start_2P } from 'next/font/google';
import './globals.css';

// Fonte pixelada só nos títulos grandes; o resto em Nunito, que é bem legível no celular.
const titleFont = Press_Start_2P({ weight: '400', subsets: ['latin'], variable: '--font-title', display: 'swap' });
const bodyFont = Nunito({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

// Endereço público, para a prévia do link no WhatsApp (a Vercel preenche sozinha).
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: 'MATCH dos Dados · Natal da Analytics',
  description: 'Amigo secreto de Natal da Analytics Pluxee: cadastre-se, receba sua frase e encontre seu MATCH!',
  openGraph: {
    title: 'MATCH dos Dados 🎄',
    description: 'Cadastre-se no amigo secreto da Analytics e encontre quem completa a sua frase.',
    locale: 'pt_BR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#141033',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${titleFont.variable} ${bodyFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
