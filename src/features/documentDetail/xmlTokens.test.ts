// Run with: node --test (through tsx). See documentView.test.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { tokenizeXml, type XmlToken } from './xmlTokens';

const kinds = (tokens: XmlToken[]) =>
  tokens.filter((t) => t.kind !== 'text' || t.text.trim()).map((t) => [t.kind, t.text]);

describe('tokenizeXml', () => {
  it('gives back the source exactly, for every kind of markup', () => {
    const samples = [
      '<?xml version="1.0" encoding="UTF-8"?>\n<Invoice xmlns:cbc="urn:x"><cbc:ID>INV-1</cbc:ID></Invoice>',
      '<a b=\'c\' d = "e"/>',
      '<!-- note --><x><![CDATA[ <raw> & ]]></x>',
      '<unterminated attr="x',
      'plain text only',
      '',
      '<a <b> c',
    ];
    for (const sample of samples) {
      assert.equal(
        tokenizeXml(sample)
          .map((t) => t.text)
          .join(''),
        sample,
      );
    }
  });

  it('classifies tags, attributes, values and punctuation', () => {
    assert.deepEqual(kinds(tokenizeXml('<cbc:ID schemeID="0235">1</cbc:ID>')), [
      ['punct', '<'],
      ['tag', 'cbc:ID'],
      ['attr', 'schemeID'],
      ['punct', '='],
      ['value', '"0235"'],
      ['punct', '>'],
      ['text', '1'],
      ['punct', '</'],
      ['tag', 'cbc:ID'],
      ['punct', '>'],
    ]);
  });

  it('classifies comments, processing instructions and self-closing tags', () => {
    const tokens = tokenizeXml('<?xml v="1"?><!-- c --><br/>');
    assert.equal(tokens[0]?.kind, 'meta');
    assert.ok(tokens.some((t) => t.kind === 'comment' && t.text === '<!-- c -->'));
    assert.ok(tokens.some((t) => t.kind === 'punct' && t.text === '/>'));
  });

  it('keeps hostile markup as plain text tokens (it is never interpreted)', () => {
    const tokens = tokenizeXml('<name><script>alert(1)</script></name>');
    assert.ok(tokens.some((t) => t.kind === 'tag' && t.text === 'script'));
    assert.equal(tokens.map((t) => t.text).join(''), '<name><script>alert(1)</script></name>');
  });
});
