'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('single and plural DOM selectors stay separate', () => {
  const helperLines = html.split('\n').filter(line => /^\s*var \$\$?=/.test(line));
  assert.equal(helperLines.filter(line => /var \$=/.test(line)).length, 1,
    'exactly one $ helper must return a single DOM element');
  assert.equal(helperLines.filter(line => /var \$\$=/.test(line)).length, 1,
    'exactly one $$ helper must return a collection');

  const single = { kind: 'single' };
  const multiple = [{ kind: 'multiple' }];
  const context = {
    d: {
      querySelector: () => single,
      querySelectorAll: () => multiple
    }
  };
  vm.runInNewContext(helperLines.join('\n'), context);

  assert.equal(context.$('#one'), single);
  assert.deepEqual(Array.from(context.$$('#many')), multiple);
});

test('French translations preserve whitespace and can switch back to English', () => {
  const match = html.match(/function translateTextNode\(node\)\s*\{[\s\S]*?\n  \}/);
  assert.ok(match, 'the page must define translateTextNode');

  const context = {
    originalTextNodes: new WeakMap(),
    currentLanguage: 'fr',
    translations: { Home: 'Accueil' }
  };
  vm.runInNewContext(match[0], context);

  const node = { nodeValue: '  Home  ' };
  context.translateTextNode(node);
  assert.equal(node.nodeValue, '  Accueil  ');

  context.currentLanguage = 'en';
  context.translateTextNode(node);
  assert.equal(node.nodeValue, '  Home  ');
});

test('language selection updates accessibility labels through the plural selector', () => {
  assert.match(html, /\$\$\('\[aria-label\],\[title\],\[placeholder\],\[alt\]'\)\.forEach/);
});

test('French is the first-visit language and both controls are connected', () => {
  assert.match(html, /return saved==='en'\|\|saved==='fr'\?saved:'fr'/);
  assert.match(html, /#language-fr['"]?\)\.addEventListener\('click',[\s\S]*?applyLanguage\('fr',true\)/);
  assert.match(html, /#language-en['"]?\)\.addEventListener\('click',[\s\S]*?applyLanguage\('en',true\)/);
});
