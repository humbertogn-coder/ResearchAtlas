import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import 'katex/dist/katex.min.css';

/**
 * Renders lesson Markdown. Raw HTML in the source is not rendered and link
 * URLs are sanitized by react-markdown, so stored content cannot inject markup.
 *
 * Math between `$...$` (inline) or `$$...$$` (display) is typeset with KaTeX,
 * which also emits MathML for assistive technology. KaTeX runs with its
 * default `trust: false`, so formulas cannot add links, classes or HTML, and a
 * formula it cannot parse is shown as its source instead of failing the page.
 */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-lesson">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: 'ignore', maxExpand: 200, maxSize: 20 }]]}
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
