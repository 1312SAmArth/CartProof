import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {benchmark} from '../src/benchmark.js';
import {run,quote,session,lowerBound,resolve} from '../src/engine.js';
import {catalog,demos,validateCatalog} from '../src/catalog.js';

test('all gold labels match both verification policies',()=>{
  const b=benchmark();
  assert.deepEqual(b.scores,[6,11,28,28]);
  assert.deepEqual([b.checks,b.full],[38,83]);
  assert.deepEqual(b,JSON.parse(readFileSync('docs/results.json')));
});
test('coupon failure reroutes and saves ₹940 vs checking out the projected leader',()=>{
  const r=run(demos[0]);
  assert.equal(r.checked.find(o=>o.id===r.estimates[0].id).total-r.payable,940);
  assert.equal(r.winner.bankOff,779);
  assert.equal(r.skipped.length,3);
});
test('filtering honors strict budgets, days, variants and bank',()=>{
  assert.equal(run('headphones under 7.05k with HDFC').status,'none');
  assert.equal(run('Nova 12 512GB').status,'clarify');
  assert.equal(run('headphones blue').status,'clarify');
  assert.equal(resolve('headphones within 10 days').budget,null);
  assert.equal(run('headphones with SBI today').status,'none');
});
test('exclusive coupon, capped discount and cashback separation',()=>{
  assert.equal(quote(catalog[0].offers[3],'SBI').discount,0);
  assert.equal(quote(catalog[0].offers[3],'SBI').bankOff,900);
  assert.equal(quote(catalog[0].offers[2],'ICICI').total,6998);
});
test('increase unlocking minimum spend does not break the floor',()=>{
  const o={id:'T',store:'Test',price:999,days:1,coupon:{code:'X',off:800,min:1000},checkout:{price:1000}};
  assert.equal(lowerBound(o,'NONE'),200);
  assert.equal(quote(o,'NONE',true).total,200);
  const other={id:'F',store:'Shop',price:700,days:1};
  const r=run('watch under 500',[{product:'Watch',variant:'A',offers:[other,o]}]);
  assert.equal(r.id,'T');
});
test('unexpected markdown requires an explicit capability',()=>{
  const data=structuredClone(catalog),o=data[0].offers[4];
  o.checkout.price=100;
  assert.throws(()=>validateCatalog(data),/allowMarkdown/);
  o.allowMarkdown=true;
  assert.equal(run(demos[0],data).payable,299);
});
test('imported fixture works, duplicates or invalid numbers fail',()=>{
  const data=JSON.parse(readFileSync('examples/custom.json'));
  assert.equal(run('Desk lamp with SBI',data).payable,1350);
  data[0].offers[1].fee=-4;
  assert.throws(()=>validateCatalog(data));
  data[0].offers[1].fee=0;
  data[0].offers[1].id='L1';
  assert.throws(()=>validateCatalog(data));
});
test('no early commitment, unchecked IDs, duplicates or unsupported tools',()=>{
  const s=session(demos[0]);s.act('search');s.act('compare');
  assert.throws(()=>s.act('finish',{id:null}));
  assert.throws(()=>s.act('checkout',{ids:['FAKE']}));
  s.act('checkout',{ids:['A1']});
  assert.throws(()=>s.act('checkout',{ids:['A1']}));
  assert.throws(()=>s.act('finish',{id:'A1'}));
  assert.throws(()=>s.act('buy',{}));
});
test('10,000 seeded catalogs agree with exhaustive search and bound every observed price',()=>{
  let seed=202712;
  const rand=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(seed/2**32*n);};
  for(let i=0;i<10000;i++){
    const offers=Array.from({length:2+rand(6)},(_,j)=>{
      const price=1+rand(5000),allowMarkdown=rand(5)===0;
      return {id:'O'+j,store:'Shop '+j,price,days:rand(5),fee:rand(200),allowMarkdown,
        coupon:{code:'CODE',off:rand(2000),min:rand(5000)},stack:!!rand(2),
        bank:{card:'HDFC',percent:rand(101),cap:rand(2000),min:rand(5000)},
        checkout:{price:allowMarkdown?1+rand(5000):price+rand(600),reject:!rand(3),stock:!!rand(5)}};
    });
    const data=[{product:'Fixture',variant:'Standard',offers}];
    const q='Fixture HDFC under '+rand(5500)+' within '+rand(6)+' days';
    const fast=run(q,data),full=run(q,data,true);
    assert.equal(fast.status,full.status);
    assert.equal(fast.id,full.id);
    assert.equal(fast.payable,full.payable);
    for(const o of offers)assert.ok(lowerBound(o,'HDFC')<=quote(o,'HDFC',true).total);
  }
});
