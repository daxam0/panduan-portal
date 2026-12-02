import type { ReactNode } from 'react';
import {
  DEFAULT_TEXT_ALIGN,
  getHighlightTwClass,
  parseRichTextAst,
  type RichAstNode,
  type TextAlignValue,
} from '../utils/richText';

const ALIGN_CLASS: Record<TextAlignValue, string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
  justify: 'text-justify',
};

interface RichTextContentProps {
  content: string;
  className?: string;
  inline?: boolean;
}

function renderAstNodes(nodes: RichAstNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    if (node.type === 'text') {
      return node.text;
    }
    if (node.type === 'br') {
      return <br key={key} />;
    }

    const children = renderAstNodes(node.children, key);
    const alignClass = node.align ? ALIGN_CLASS[node.align] : '';

    switch (node.tag) {
      case 'strong':
        return (
          <strong key={key} className="font-semibold">
            {children}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {children}
          </em>
        );
      case 'u':
        return (
          <u key={key} className="underline underline-offset-2">
            {children}
          </u>
        );
      case 'mark': {
        const bgClass = getHighlightTwClass(node.highlight);
        return (
          <mark
            key={key}
            className={`${bgClass} text-neutral-900 px-0.5 rounded-[2px]`}
          >
            {children}
          </mark>
        );
      }
      case 'ol':
        return (
          <ol
            key={key}
            className={`list-decimal pl-5 space-y-1 marker:font-mono marker:text-[11px] marker:font-semibold marker:text-neutral-500 ${alignClass}`.trim()}
          >
            {children}
          </ol>
        );
      case 'ul':
        return (
          <ul
            key={key}
            className={`list-disc pl-5 space-y-1 marker:text-neutral-500 ${alignClass}`.trim()}
          >
            {children}
          </ul>
        );
      case 'li':
        return (
          <li key={key} className={`pl-0.5 leading-relaxed ${alignClass}`.trim()}>
            {children}
          </li>
        );
      case 'p':
        return (
          <p key={key} className={`leading-relaxed ${alignClass}`.trim()}>
            {children.length > 0 ? children : <br />}
          </p>
        );
      default:
        return <span key={key}>{children}</span>;
    }
  });
}

export function RichTextContent({
  content,
  className = '',
  inline = false,
}: RichTextContentProps) {
  if (!content || !content.trim()) return null;

  const ast = parseRichTextAst(content);
  if (ast.length === 0) return null;

  if (
    inline &&
    ast.length === 1 &&
    ast[0].type === 'element' &&
    ast[0].tag === 'p'
  ) {
    const inlineAlignClass =
      ast[0].align && ast[0].align !== DEFAULT_TEXT_ALIGN
        ? `block ${ALIGN_CLASS[ast[0].align]}`
        : '';
    return (
      <span className={`${inlineAlignClass} ${className}`.trim()}>
        {renderAstNodes(ast[0].children, 'rtc-inline')}
      </span>
    );
  }

  return (
    <div className={`space-y-1.5 ${ALIGN_CLASS[DEFAULT_TEXT_ALIGN]} ${className}`.trim()}>
      {renderAstNodes(ast, 'rtc')}
    </div>
  );
}
