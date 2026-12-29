import {run,resolve,fits,rank} from './engine.js';
import {catalog} from './catalog.js';

// Hand-labelled outcomes. No expected values are computed by the engine.
export const cases = [
  ['Failed coupon','Arc Pro headphones under ₹8,000 with HDFC','A2',7050],
  ['Bank switch','headphones with ICICI','A3',6998],
  ['Exclusive benefits','Arc Pro with SBI','A4',6790],
  ['Repriced listing','headphones without a card','A4',7290],
  ['Strict ceiling','Arc Pro under 7050 HDFC',null,null],
  ['Inclusive ceiling','Arc Pro up to 7050 HDFC','A2',7050],
  ['Shipping fee','headphones within 1 day','A2',7829],
  ['Too late','headphones today',null,null],
  ['Ineligible bank','headphones under 7200 with AXIS',null,null],
  ['Delivery cutoff','headphones with ICICI within 2 days','A4',7290],
  ['One rupee gap','Nova 12 128 GB with SBI','B1',22499],
  ['Stack & round','Nova 12 128GB with HDFC','B4',21600],
  ['Stock loss','Nova 12 128 GB','B2',23048],
  ['Cashback excluded','Nova 12 128 GB under 23000',null,null],
  ['Fastest option','Nova 12 128GB by tomorrow','B2',23048],
  ['Exact variant','Nova 12 256GB with ICICI','C1',24000],
  ['Bank cap','Nova 12 256GB with SBI','C3',25100],
  ['Reprice remains best','Nova 12 256GB','C2',25999],
  ['Deadline reversal','Nova 12 256GB with SBI within 2 days','C2',25999],
  ['Budget miss','Nova 12 256GB under ₹25k',null,null],
  ['Tie on payable','Stride One UK 9','D2',3399],
  ['Card alone wins','Stride One with HDFC','D2',3330],
  ['No stock fallback','shoes under 3350',null,null],
  ['One day only','shoes within 1 day with SBI','D2',3399],
  ['Ambiguous capacity','Nova 12 under 25k','?',null],
  ['Unavailable size','shoes UK 8','?',null],
  ['Missing product','coffee grinder','?',null],
  ['Ambiguous card','headphones with ICICI or SBI','?',null],
];
export const identity = r => r.status==='clarify'?'?':r.id;
export function benchmark(){
  const rows=cases.map(([name,query,id,total])=>{
    const {item,...intent}=resolve(query);
    const r=run(query), all=run(query,catalog,true);
    const list=item?.offers.filter(o=>o.days<=intent.days).map(o=>({...o,total:o.price})).sort(rank)||[];
    function predict(q){return !item?['?',null]:q && fits(intent,q.total)?[q.id,q.total]:[null,null];}
    const predictions=[predict(list[0]),predict(r.estimates[0]),[identity(all),all.payable],[identity(r),r.payable]];
    const exact=predictions.map(([i,t])=>i===id && t===total);
    return {name,query,id,total,predictions,exact,checks:r.checked.length,full:all.checked.length};
  });
  const scores=rows[0].exact.map((_,i)=>rows.filter(row=>row.exact[i]).length);
  return {scores,rows,checks:rows.reduce((sum,r)=>sum+r.checks,0),full:rows.reduce((sum,r)=>sum+r.full,0)};
}
