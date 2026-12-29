import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {benchmark,cases} from '../src/benchmark.js';
import {run,quote,session,lowerBound,resolve,replay} from '../src/engine.js';
import {catalog,demos,validateCatalog} from '../src/catalog.js';

test('all gold labels match both verification policies',()=>{
  const b=benchmark();
  assert.deepEqual(b.scores,[15,22,40]);
  assert.deepEqual([b.checks,b.full],[44,100]);
  assert.deepEqual(b.calls,[40,71,155]);
  assert.equal(b.fullExact,cases.length);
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

test('serialized evidence replays all decisions and rejects altered observations or winners',()=>{
  for(const [,query] of cases){
    const r=JSON.parse(JSON.stringify(run(query)));
    assert.equal(replay(r).id,r.id);
  }
  const r=run(demos[0]);
  const copy=structuredClone(r);
  copy.trace[2].output[0].total=1;
  assert.throws(()=>replay(copy),/mismatch/);
  assert.throws(()=>replay({...r,payable:0}),/does not match/);
  assert.throws(()=>replay({...r,trace:r.trace.slice(0,-1)}),/does not match/);
  r.snapshot[0].offers[0].checkout.reject=false;
  assert.throws(()=>replay(r),/mismatch/);
});

test('mutating a quote, request args or observation cannot rewrite a decision',()=>{
  const data=structuredClone(catalog);
  const s=session(demos[0],data);
  data[0].offers[0].checkout.reject=false;
  s.act('search');s.act('compare')[1].floor=9000;
  const args={ids:['A1']};
  const observed=s.act('checkout',args);
  observed[0].total=1;
  args.ids[0]='A2';
  assert.throws(()=>s.act('finish',{id:'A1'}));
  s.act('checkout',{ids:['A2']});
  s.act('finish',{id:'A2'});
  assert.equal(replay(s.result).payable,7050);
});

test('bank and coupon choices include all four paths, with failed combinations explained',()=>{
  const q=quote(catalog[0].offers[1],'HDFC',true);
  assert.deepEqual(q.alternatives.map(a=>a.total),[8329,7500,7829,7050]);
  const shoe=quote(catalog[3].offers[1],'HDFC',true);
  assert.match(shoe.alternatives[3].reason,/minimum/);
  assert.equal(shoe.alternatives[3].total,null);
  const flat=quote({id:'T',store:'Shop',price:100,fee:20,days:1,coupon:{code:'BIG',off:500,min:100}},'NONE',true);
  assert.equal(flat.total,20);
  assert.equal(quote(catalog[0].offers[0],'NONE',true).alternatives[1].total,null);
});

test('exact identity, one cap and one deadline are enforced conservatively',()=>{
  for(const q of ['Nova 12 128 GB 5G','shoes UK 9.5','Nova 12 512 GB','headphones under 7,0,50',
    'headphones ₹7050.50','headphones tomorrow within 2 days','headphones -1 days',
    'headphones under 10k up to ₹6k','headphones without HDFC','headphones with KOTAK',
    'headphones under 8k in 2 hours','Stride One UK 9 wide','Nova 12 128GB and headphones'])
    assert.equal(run(q).status,'clarify',q);
  assert.equal(run('Sonic Arc Pro Graphite, up to ₹7,050, with HDFC within 1 day').payable,7050);
  assert.equal(run('Stride One UK9 with HDFC under 3.331k').payable,3330);
  const input=structuredClone(catalog);
  input[2].variant='128GB';
  assert.throws(()=>validateCatalog(input),/duplicate/);
});

test('invalid nested catalog fields and unchecked credentials are refused',()=>{
  for(const extra of [{bank:{card:'SBI',percent:101,cap:30,min:1}},{coupon:{code:'X',off:1.1,min:0}},
                      {checkout:{stock:'true'}},{apiKey:'private'},{checkout:{reject:true}},{price:0}]){
    const data=structuredClone(catalog);
    Object.assign(data.at(-1).offers[0],extra);
    assert.throws(()=>validateCatalog(data));
  }
});

test('stable ID is decisive after payable and speed regardless of input order',()=>{
  const data=structuredClone(catalog);
  for(const offers of [data[4].offers,[...data[4].offers].reverse()]){
    const r=run('speaker up to ₹1500',[{...data[4],offers}]);
    assert.equal(r.id,'E1');
    assert.equal(r.checked.length,1);
  }
});
