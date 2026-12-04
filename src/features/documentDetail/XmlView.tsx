import { tokenizeXml, type XmlTokenKind } from './xmlTokens';

// Colour per token kind. Each token is a React text node, so the XML is never interpreted as HTML.
const CLASS: Record<XmlTokenKind, string> = {
  text: '',
  punct: 'text-slate-500 dark:text-slate-400',
  tag: 'text-sky-700 dark:text-sky-300',
  attr: 'text-amber-700 dark:text-amber-300',
  value: 'text-emerald-700 dark:text-emerald-300',
  comment: 'italic text-slate-400 dark:text-slate-500',
  meta: 'text-violet-700 dark:text-violet-300',
};

export function XmlView({ source }: { source: string }) {
  const tokens = tokenizeXml(source);
  return (
    <pre
      data-testid="xml-view"
      className="max-h-[560px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-900"
    >
      {tokens.map((token, index) => (
        <span key={index} className={CLASS[token.kind]}>
          {token.text}
        </span>
      ))}
    </pre>
  );
}
