'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const root=path.join(__dirname,'..');
const pages=fs.readdirSync(root).filter(name=>/^(?:[a-z-]+-1099-tax-calculator|1099-tax-calculator-by-state)\.html$/.test(name));
test('state tax tables keep their semantic markup in individually labeled scroll regions',()=>{
 assert.ok(pages.length>1);
 for (const name of pages) {
  const html=fs.readFileSync(path.join(root,name),'utf8');
  const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  const tables=Array.from(markup.matchAll(/<table\b/g));
  assert.ok(tables.length,name);
  for (const table of tables)
   assert.match(markup.slice(Math.max(0,table.index-400),table.index),/<div class="(?:tablewrap|state-tax-table-scroll)" role="region" tabindex="0" aria-label="[^"]+">\s*$/,name);
  assert.match(html,/\.(?:tablewrap|state-tax-table-scroll)\{[^}]*overflow-x:auto/,name);
 }
});

test('generated local payment schedules also have labelled keyboard scroll regions',()=>{
 for (const [state,count] of [['michigan',2],['ohio',1],['pennsylvania',2]]) {
  const html=fs.readFileSync(path.join(root,state+'-1099-tax-calculator.html'),'utf8');
  assert.equal((html.match(/ls \+= ".*?<table><thead>/g)||[]).length,count,state);
  assert.equal((html.match(/ls \+= "<div class='state-tax-table-scroll' role='region' tabindex='0' aria-label='[^']+'><table>/g)||[]).length,count,state);
  assert.equal((html.match(/ls \+= "<\/tbody><\/table><\/div>"/g)||[]).length,count,state);
 }
});

test('state comparison prose wraps unbroken labels within the viewport',()=>{
 const html=fs.readFileSync(path.join(root,'1099-tax-calculator-by-state.html'),'utf8');
 assert.match(html,/main p\{overflow-wrap:anywhere\}/);
});
