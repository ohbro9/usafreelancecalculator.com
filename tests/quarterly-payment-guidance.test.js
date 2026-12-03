'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'../quarterly-tax-calculator.html'),'utf8');
const script=Array.from(html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g), x=>x[1]).find(x=>x.includes('function computeTax'));
const input={year:2026,status:'single',gross:75000,expenses:15000,w2:0,withholding:0,priorTax:null,priorHigh:false,priorZeroEligible:false};
function setup(overrides={}, now='2026-12-03T12:00:00'){
 const fields=new Map();
 const el=id=>{if(!fields.has(id)) fields.set(id,{value:'',textContent:'',innerHTML:'',checked:false,addEventListener(){}});return fields.get(id);};
 for(const [id,val] of Object.entries({...input,...overrides})){
  if(id==='status') continue;
  if(typeof val==='boolean') el(id).checked=val; else el(id).value=val==null?'':String(val);
 }
 const DateAt=class extends Date{constructor(...args){super(...(args.length?args:[now]));}};
 const c={Date:DateAt,document:{getElementById:el,querySelector:()=>({value:overrides.status??'single'}),querySelectorAll:()=>[]}};
 vm.createContext(c);vm.runInContext(script,c);
 return {c,el};
}
test('small unpaid balance calls for $0 required even with no withholding',()=>{
 const {el}=setup({gross:5000,expenses:0});
 assert.equal(el('harborOut').textContent,'$0.00');
 assert.match(el('verdictOut').textContent,/under the \$1,000/i);
 assert.doesNotMatch(el('verdictOut').textContent,/pay at least/i);
 assert.match(el('breakdownOut').innerHTML,/\$706.48/);
});
test('threshold uses balance after withholding and includes exactly $1,000',()=>{
 const {c}=setup(), total=c.computeTax(input).total;
 assert.equal(c.computeTax({...input,withholding:total-999.99}).noPaymentReason,'under-threshold');
 assert.notEqual(c.computeTax({...input,withholding:total-1000}).noPaymentReason,'under-threshold');
});
test('eligible prior zero differs from blank and 110% still works',()=>{
 assert.notEqual(setup().el('harborOut').textContent,'$0.00');
 assert.notEqual(setup({priorTax:0}).el('harborOut').textContent,'$0.00');
 const zero=setup({priorTax:0,priorZeroEligible:true});
 assert.equal(zero.el('harborOut').textContent,'$0.00');
 assert.match(zero.el('verdictOut').textContent,/prior-year tax liability/i);
 assert.equal(setup({priorTax:5000,priorHigh:true}).el('harborOut').textContent,'$1,375.00');
});
test('2027 dates match the selected year and are projected',()=>{
 const {el}=setup({year:2027,priorTax:5000,priorHigh:true});
 assert.match(el('verdictOut').textContent,/projected.*Apr 15, 2027.*tax year 2027/i);
 assert.doesNotMatch(el('verdictOut').textContent,/Jan 15, 2027/);
 assert.match(el('scheduleOut').innerHTML,/Jan 18, 2028 \(projected\)/);
});
test('past selected year does not borrow next year date',()=>{
 const {el}=setup({},'2027-02-01T16:00:00');
 assert.match(el('verdictOut').textContent,/all scheduled .*tax year 2026.*passed/i);
 assert.doesNotMatch(el('verdictOut').textContent,/Apr 15, 2027/);
});
test('payment guidance points to IRS Direct Pay, not individual EFTPS',()=>{
 assert.match(html,/href="https:\/\/www\.irs\.gov\/payments\/direct-pay"/);
 assert.doesNotMatch(html,/through EFTPS/i);
});
