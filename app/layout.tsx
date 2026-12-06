import type { Metadata } from 'next';
import { Inter, Libre_Baskerville } from 'next/font/google';
import { Cabecalho } from '@/components/cabecalho';
import { Rodape } from '@/components/rodape';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

const libreBaskerville = Libre_Baskerville({
  variable: '--font-libre-baskerville',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: {
    default: 'XadrezMineiros',
    template: '%s · XadrezMineiros',
  },
  description:
    'Torneios de xadrez do XadrezMineiros: inscrições, rodadas, resultados e classificação.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${libreBaskerville.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Cabecalho />
        <main className="flex-1">{children}</main>
        <Rodape />
        <Toaster theme="light" position="top-center" />
      </body>
    </html>
  );
}
