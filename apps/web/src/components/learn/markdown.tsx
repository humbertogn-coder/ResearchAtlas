import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Renders lesson Markdown. Raw HTML in the source is not rendered and link
 * URLs are sanitized by react-markdown, so stored content cannot inject markup.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-lesson">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: label }) => (
            <a href={href} rel="noreferrer noopener">
              {label}
            </a>
          ),
          // Wide tables and code scroll inside their own box instead of the page.
          table: ({ children: rows }) => (
            <div className="overflow-x-auto">
              <table>{rows}</table>
            </div>
          ),
          pre: ({ children: code }) => <pre tabIndex={0}>{code}</pre>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
