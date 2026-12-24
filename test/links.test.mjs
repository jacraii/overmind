import test from 'node:test';
import assert from 'node:assert/strict';
import { pieces, spoken } from '../public/links.js';

const links = (text) => pieces(text).filter((p) => p.href).map((p) => [p.text, p.href]);

test('source links and bare addresses can be opened', () => {
  assert.deepEqual(links('Blue light scatters [1](https://example.org/sky).'), [['[1]', 'https://example.org/sky']]);
  assert.deepEqual(links('[[2]](https://a.com)'), [['[2]', 'https://a.com']]);
  assert.deepEqual(links('1. [[2026] Best **laptops**](https://a.com/x?y=1&z=2)'), [['[2026] Best laptops', 'https://a.com/x?y=1&z=2']]);
  assert.deepEqual(links('[Sky](https://en.wikipedia.org/wiki/Sky_(disambiguation)) (and https://en.wikipedia.org/wiki/Blue_(color)).'), [['Sky', 'https://en.wikipedia.org/wiki/Sky_(disambiguation)'], ['en.wikipedia.org/wiki/Blue_(color)', 'https://en.wikipedia.org/wiki/Blue_(color)']]);
  assert.deepEqual(links('See https://www.example.com/a, or (http://b.com).'), [['example.com/a', 'https://www.example.com/a'], ['b.com', 'http://b.com']]);
  assert.equal(pieces(`https://a.com/${'x'.repeat(200)}`)[0].text.length, 45);
  assert.equal(pieces('[Go](https://www.example.com/a)')[0].site, 'example.com');
});

test('nothing but a web address becomes a link, and no words get lost', () => {
  for (const text of ['[x](javascript:alert(1))', '[x](data:text/html,hi)', '[x](file:///C:/a)', 'vbscript:x', '[x](//a.com)', '[x](https://)', '`https://a.com`', 'https://', '[not a link] (yes)', '[[[[[[', '** **'])
    assert.deepEqual(links(text), [], text);
  assert.deepEqual(pieces('**bold** `code` and @claude'), [{ bold: 'bold' }, { text: ' ' }, { code: 'code' }, { text: ' and @claude' }]);
  assert.deepEqual(pieces('[x](javascript:alert(1))'), [{ text: '[x](javascript:alert(1))' }]);
  assert.deepEqual(pieces(''), []);
  assert.deepEqual(pieces('In *Titan Souls*, 2 * 3 * 4 and a*b*c'), [{ text: 'In ' }, { italic: 'Titan Souls' }, { text: ', 2 * 3 * 4 and a*b*c' }]);
});

test('a reply reads well out loud', () => {
  assert.equal(spoken('**Blue [1](https://a.com)** light *scatters* [2](https://b.com). See [the guide](https://c.com) or https://d.com/x.'), 'Blue light scatters. See the guide or a link.');
});

test('a huge messy message does not freeze the page', () => {
  const started = Date.now();
  for (const bit of ['*', '*a', ' *a b', '[', '[a', '[a](', 'https://', '[a](https://x(', '**', '`', '(', 'http://a.b/(']) pieces(bit.repeat(4000));
  assert.ok(Date.now() - started < 1500, `${Date.now() - started} ms`);
});
