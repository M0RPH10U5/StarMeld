import test from 'node:test';
import assert from 'node:assert/strict';
import { parseIni, serializeIni } from '../js/ini-parser.js';
import { MergeEngine } from '../js/merge-engine.js';

test('INI parsing and serialization preserve values and UTF-8 BOM', () => {
    const entries = parseIni('\uFEFF; comment\r\na=one=two\r\nb=é\r\n');
    assert.deepEqual([...entries], [['a', 'one=two'], ['b', 'é']]);
    assert.equal(serializeIni(entries), '\uFEFFa=one=two\r\nb=é\r\n');
});

test('category and priority merges retain stock keys and respect selections', () => {
    const engine = new MergeEngine({ classifyAll: keys => new Map([...keys].map(key => [key, key === 'a' ? 'A' : 'B'])) });
    engine.setStock(parseIni('a=stock\nb=stock\nc=stock'));
    engine.addImport('first', parseIni('a=first\nb=first'));
    engine.addImport('second', parseIni('a=second\nc=second'));
    const category = engine.merge(new Map([['A', 'second']])).merged;
    assert.deepEqual([...category], [['a', 'second'], ['b', 'stock'], ['c', 'stock']]);
    const priority = engine.mergePriority(['first', 'second']).merged;
    assert.deepEqual([...priority], [['a', 'first'], ['b', 'first'], ['c', 'second']]);
});
