import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('./university-cost-brackets.ts', import.meta.url), 'utf8');
// Strip the unused type import so Node executes this standalone helper cleanly.
const standalone = source.replace(/^import .*university-directory';\n/m, '');
const { outputText } = ts.transpileModule(standalone, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('parses China CNY/RMB, Malaysia RM/MYR, UK GBP, Korea KRW, Thailand THB, Europe EUR/USD annual fees', () => {
  const cn = mod.parseAnnualTuitionText('19,500 – 25,000 CNY/Year');
  assert.equal(cn.currency, 'CNY');
  assert.equal(cn.amount, 19500);
  assert.equal(cn.highAmount, 25000);
  assert.equal(cn.fromLabel, 'From CNY 19,500 / yr');

  const my = mod.parseAnnualTuitionText('RM 18,500 / yr (~BDT 5.0L)');
  assert.equal(my.currency, 'MYR');
  assert.equal(my.amount, 18500);
  assert.equal(my.fromLabel, 'From MYR 18,500 / yr');

  const uk = mod.parseAnnualTuitionText('GBP 27,720 / year');
  assert.equal(uk.currency, 'GBP');
  assert.equal(uk.amount, 27720);

  const kr = mod.parseAnnualTuitionText('KRW 6,200,000 / year (approx. KRW 3,100,000 / semester)');
  assert.equal(kr.currency, 'KRW');
  assert.equal(kr.amount, 6200000);

  const th = mod.parseAnnualTuitionText('THB 170,000 / year (approx. THB 85,000 / semester)');
  assert.equal(th.currency, 'THB');
  assert.equal(th.amount, 170000);
});

test('ignores unverified placeholder strings and pure total-program fees', () => {
  assert.equal(mod.parseAnnualTuitionText('Dated official fee requires confirmation'), null);
  assert.equal(mod.parseAnnualTuitionText('EUR 8,910 total'), null);
  assert.equal(mod.parseAnnualTuitionText(''), null);
});

test('selects country-native budget brackets for China and Malaysia and BDT lakh brackets globally', () => {
  const cnBrackets = mod.getBudgetBrackets('China');
  assert.equal(cnBrackets[0].unit, 'CNY');
  assert.equal(cnBrackets.length, 7);

  const myBrackets = mod.getBudgetBrackets('Malaysia');
  assert.equal(myBrackets[0].unit, 'MYR');
  assert.ok(myBrackets[0].label.includes('MYR'));

  const ukBrackets = mod.getBudgetBrackets('United Kingdom');
  assert.equal(ukBrackets[0].unit, 'GBP');

  const huBrackets = mod.getBudgetBrackets('Hungary');
  assert.equal(huBrackets[0].unit, 'EUR');

  const allBrackets = mod.getBudgetBrackets('');
  assert.equal(allBrackets[0].unit, 'BDT_LAKH');

  const cnFee = mod.parseAnnualTuitionText('22,000 CNY/Year');
  assert.equal(mod.findBracketIndex(cnFee, cnBrackets), 2);
});

test('formats QS world rank pills and identifies Top 200', () => {
  const um = mod.formatRankPill({ publisher: 'QS', rank: '60', scope: 'world' });
  assert.equal(um.label, 'QS #60');
  assert.equal(um.isTop200, true);

  const range = mod.formatRankPill({ publisher: 'QS World', rank: '1001-1200', scope: 'world' });
  assert.equal(range.label, 'QS 1001-1200');
  assert.equal(range.isTop200, false);
});
