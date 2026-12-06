'use client';

import { useEffect } from 'react';

/** Erro no layout raiz: documento próprio, sem o CSS do site (estilos inline). */
export default function ErroGlobal({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1rem',
          padding: '1rem',
          textAlign: 'center',
          background: '#f6f0e4',
          color: '#2a2118',
          fontFamily: 'Georgia, "Times New Roman", serif',
        }}
      >
        <title>Erro · XadrezMineiros</title>
        <h1 style={{ fontSize: '1.75rem', margin: 0 }}>Algo deu errado</h1>
        <p style={{ color: '#7a6650', margin: 0, fontFamily: 'system-ui, sans-serif' }}>
          Não foi possível carregar o XadrezMineiros agora. Tente de novo em instantes.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', fontFamily: 'system-ui, sans-serif' }}>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              cursor: 'pointer',
              border: '1px solid #a9711a',
              background: 'transparent',
              color: '#a9711a',
              borderRadius: '0.375rem',
              padding: '0.5rem 1rem',
              fontSize: '0.875rem',
            }}
          >
            Tentar de novo
          </button>
          {/* Link normal (não `next/link`): recarrega o documento inteiro. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            style={{
              background: '#a9711a',
              color: '#fff',
              borderRadius: '0.375rem',
              padding: '0.5rem 1rem',
              fontSize: '0.875rem',
              textDecoration: 'none',
            }}
          >
            Voltar ao início
          </a>
        </div>
      </body>
    </html>
  );
}
