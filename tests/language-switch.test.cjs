'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const dictionaryMatch = html.match(/var translations=(\{[\s\S]*?\});/);
assert.ok(dictionaryMatch, 'the page must define its translation dictionary');
const translations = JSON.parse(dictionaryMatch[1]);

test('single and plural DOM selectors stay separate', () => {
  const helperLines = html.split('\n').filter(line => /^\s*var \$\$?=/.test(line));
  assert.equal(helperLines.filter(line => /var \$=/.test(line)).length, 1);
  assert.equal(helperLines.filter(line => /var \$\$=/.test(line)).length, 1);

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
    translations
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
  assert.match(html, /#language-fr['"]?\)\.addEventListener\('click',[\s\S]*?switchLanguage\('fr'\)/);
  assert.match(html, /#language-en['"]?\)\.addEventListener\('click',[\s\S]*?switchLanguage\('en'\)/);
  assert.match(html, /function switchLanguage\(language\)/);
});

test('founder-page narratives have French translations', () => {
  const requiredNarratives = [
    'My interests span software architecture, full-stack engineering, digital product design and creative direction. I pay attention to the whole experience: the data model beneath it, the interactions around it, and the visual language that gives it coherence. LITHOVEX AI is one expression of that range; I founded it and led its development.',
    'I like to understand a problem from first principles, map its moving parts, choose a clear direction and refine the result through real use and real constraints. Sound engineering and expressive design matter to me in equal measure.',
    'LITHOVEX AI began as a way to work with many AI models in one place and has grown into a platform for exploring, comparing, and using them. Its public site is a catalog of model guides with side-by-side comparisons, a skills library, and a browser workspace for the models it supports.',
    'LITHOVEX Agency is the digital studio associated with my work. Its scope includes custom websites, full-stack applications, digital platforms, business software, automation and interface engineering. Projects are delivered by the LITHOVEX team and external collaborators.',
    'A real-estate technology partnership listed on the LITHOVEX founder page. The collaboration covered the company’s primary digital platform, property-management interfaces, and AI-integrated features. Presented here as partnership delivery, not as a separate solo-owned product.'
  ];

  for (const narrative of requiredNarratives) {
    assert.ok(translations[narrative], `missing French translation for: ${narrative.slice(0, 64)}…`);
  }
});
