import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';

/**
 * Markdown escrito pelo admin (ex.: regulamento), com tabelas e listas de tarefas (GFM). HTML
 * cru é ignorado e URLs perigosas (`javascript:` etc.) são removidas pelo `react-markdown`.
 */
export function Markdown({ texto, className }: { texto: string; className?: string }) {
  return (
    <div
      className={cn(
        'prose prose-sm max-w-none break-words prose-stone',
        'prose-headings:font-titulo prose-headings:text-texto prose-a:text-destaque',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer nofollow">
              {children}
            </a>
          ),
        }}
      >
        {texto}
      </ReactMarkdown>
    </div>
  );
}
