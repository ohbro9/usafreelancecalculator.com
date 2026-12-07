const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const page = fs.readFileSync(path.join(__dirname, '../california-1099-tax-calculator.html'), 'utf8');
const engine = page.slice(page.indexOf('  var FED ='), page.indexOf('  function row('));
const estimate = vm.runInNewContext(engine + '\ncompute');
function near(actual, expected) { assert.ok(Math.abs(actual - expected) < .011, actual + ' != ' + expected); }

test('resident single CA estimate includes deductible half-SE and 2026 scheduled tax', () => {
  const r = estimate(75000, 'single', 0);
  near(r.halfSe, 5298.58125);
  near(r.caTaxable, 63801.41875);
  const ftb = 2054.96 + (63801.41875 - 59498) * .08 - 158;
  near(r.caTax, ftb);
  near(r.fedTotal, 17101.474625);
  near(r.total, 19342.708125);
  [672.37, 896.49, 0, 672.37].forEach((v, i) => near(r.caInst[i], v));
  near(r.caInst.reduce((a, b) => a + b), r.caTax);
});

test('joint and head of household each use their 2026 schedule', () => {
  const joint = estimate(85000, 'mfj', 0);
  const hoh = estimate(75000, 'hoh', 0);
  near(joint.caTax, 857.16 + (85000 - 6005.05875 - 11800 - 54314) * .04 - 316);
  near(hoh.caTax, 857.05 + (75000 - 5298.58125 - 11800 - 54316) * .04 - 158);
});

test('zero, wage cap, and disclosed before-credit boundary', () => {
  near(estimate(0, 'single', 0).total, 0);
  const wageCap = estimate(20000, 'single', 184500);
  near(wageCap.ss, 0);
  near(wageCap.halfSe, 20000 * .9235 * .029 / 2);
  const below = estimate(0, 'single', 199999);
  assert.equal(below.caBeforeCreditOnly, false);
  assert.equal(below.credit, 158);
  const at = estimate(0, 'single', 200000);
  assert.equal(at.caBeforeCreditOnly, true);
  assert.equal(at.credit, 0);
  assert.ok(estimate(1200000, 'single', 0).bhst > 0);
});

test('FAQ matches public text and payment figures are clearly illustrative', () => {
  const decode = s => s.replaceAll('&amp;', '&').replaceAll('&lt;', '<');
  const ld = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(([, raw]) => JSON.parse(raw)).find(x => x['@type'] === 'FAQPage');
  const visible = [...page.matchAll(/<details><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)]
    .map(([, q, a]) => [decode(q), decode(a)]);
  assert.deepEqual(ld.mainEntity.map(x => [x.name, x.acceptedAnswer.text]), visible);
  assert.match(page, /id="res-ca">\$2,241\.23/);
  assert.match(page, /do not subtract withholding or prior payments/);
  assert.match(page, /This cutoff is a tool limit/);
  assert.doesNotMatch(page, /\$2,774\.57|\$19,876\.04|California figures for tax year 2025/);
});
