// Splits XML into tokens for display. Nothing here is rendered as HTML: the view puts each token in a text node.
// Concatenating the tokens gives back the source exactly (tested in xmlTokens.test.ts).
export type XmlTokenKind = 'text' | 'punct' | 'tag' | 'attr' | 'value' | 'comment' | 'meta';

export interface XmlToken {
  kind: XmlTokenKind;
  text: string;
}

const SPACE = /\s+/y;
const NAME = /[^\s/>="']+/y;
const ATTR_NAME = /[^\s/>="']+(?=\s*=)/y;
const QUOTED = /"[^"]*"|'[^']*'/y;

function matchAt(pattern: RegExp, source: string, index: number): string | null {
  pattern.lastIndex = index;
  return pattern.exec(source)?.[0] ?? null;
}

export function tokenizeXml(source: string): XmlToken[] {
  const tokens: XmlToken[] = [];
  const push = (kind: XmlTokenKind, text: string) => {
    if (text) tokens.push({ kind, text });
  };
  const n = source.length;
  let i = 0;

  // Comments, CDATA and processing instructions are taken whole, up to their end marker (or the end of input).
  const takeUntil = (marker: string, from: number): number => {
    const end = source.indexOf(marker, from);
    return end < 0 ? n : end + marker.length;
  };

  while (i < n) {
    if (source.startsWith('<!--', i)) {
      const stop = takeUntil('-->', i + 4);
      push('comment', source.slice(i, stop));
      i = stop;
    } else if (source.startsWith('<![CDATA[', i)) {
      const stop = takeUntil(']]>', i + 9);
      push('text', source.slice(i, stop));
      i = stop;
    } else if (source.startsWith('<?', i)) {
      const stop = takeUntil('?>', i + 2);
      push('meta', source.slice(i, stop));
      i = stop;
    } else if (source[i] === '<') {
      const closing = source[i + 1] === '/';
      push('punct', closing ? '</' : '<');
      i += closing ? 2 : 1;
      const name = matchAt(NAME, source, i);
      if (name) {
        push('tag', name);
        i += name.length;
      }
      // Attributes until the end of the tag.
      while (i < n && source[i] !== '>' && !source.startsWith('/>', i)) {
        const space = matchAt(SPACE, source, i);
        const attr = space ? null : matchAt(ATTR_NAME, source, i);
        const quoted = space || attr ? null : matchAt(QUOTED, source, i);
        if (space) {
          push('text', space);
          i += space.length;
        } else if (attr) {
          push('attr', attr);
          i += attr.length;
        } else if (source[i] === '=') {
          push('punct', '=');
          i += 1;
        } else if (quoted) {
          push('value', quoted);
          i += quoted.length;
        } else {
          push('text', source[i]!);
          i += 1;
        }
      }
      if (source.startsWith('/>', i)) {
        push('punct', '/>');
        i += 2;
      } else if (source[i] === '>') {
        push('punct', '>');
        i += 1;
      }
    } else {
      const next = source.indexOf('<', i);
      const stop = next < 0 ? n : next;
      push('text', source.slice(i, stop));
      i = stop;
    }
  }
  return tokens;
}
