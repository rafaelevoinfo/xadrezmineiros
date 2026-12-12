import type { Metadata } from 'next';
import { DM_Sans, Newsreader } from 'next/font/google';
import { Cabecalho } from '@/components/cabecalho';
import { Rodape } from '@/components/rodape';
import { Toaster } from '@/components/ui/sonner';
import './globals.css';

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
});

const newsreader = Newsreader({
  variable: '--font-newsreader',
  subsets: ['latin'],
  style: ['normal', 'italic'],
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
    <html lang="pt-BR" className={`${dmSans.variable} ${newsreader.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <Cabecalho />
        <main className="flex-1">{children}</main>
        <Rodape />
        <Toaster theme="light" position="top-center" />
      </body>
    </html>
  );
}
