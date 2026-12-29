import {run,session,fits,rank} from './engine.js';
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
  ['Stable ID tie','Orbit Mini Slate up to 1500 within 2 days','E1',1500],
  ['Easy exact fit','speaker under 1501 tomorrow','E1',1500],
  ['No discounts needed','Orbit Mini under ₹2,000 with HDFC','E1',1500],
  ['Unreachable budget','speaker under ₹1,500',null,null],
  ['Unknown capacity','Nova 12 1 TB under 50k','?',null],
  ['Conflicting capacities','Nova 12 128GB 256GB with SBI','?',null],
  ['Different model','Nova 12 Pro 128GB','?',null],
  ['Unknown colour','Sonic Arc Pro Arctic Purple','?',null],
  ['Wrong sizing system','Stride One US 9','?',null],
  ['Card minimum after coupon','Stride One UK 9 up to 3330 with HDFC tomorrow','D2',3330],
  ['Fee boundary','Nova 12 128GB up to 23047 tomorrow',null,null],
  ['Stock and budget','Nova 12 128 GB within 3 days up to 23048','B2',23048],
];
export const identity = r => r.status==='clarify'?'?':r.id;
export const strategies=['Sticker price','Projected offers','Adaptive checkout'];

// Baselines are predictions only. Neither has permission to commit an offer.
function baseline(query,project){
  const s=session(query);
  const intent=s.act('search');
  if(!intent.product) return {prediction:['?',null],calls:1};
  const first=project?s.act('compare')[0]:intent.offers.filter(o=>o.days<=intent.days)
    .map(o=>({...o,total:o.price})).sort(rank)[0];
  const prediction=first && fits(intent,first.total)?[first.id,first.total]:[null,null];
  return {prediction,calls:project?2:1};
}

export function benchmark(){
  const rows=cases.map(([name,query,id,total])=>{
    const sticker=baseline(query,false), projected=baseline(query,true);
    const r=run(query), all=run(query,catalog,true);
    const predictions=[sticker.prediction,projected.prediction,[identity(r),r.payable]];
    const exact=predictions.map(([i,t])=>i===id && t===total);
    return {name,query,id,total,predictions,exact,calls:[sticker.calls,projected.calls,r.trace.length],
      checks:r.checked.length,full:all.checked.length,fullCalls:all.trace.length,
      fullExact:identity(all)===id && all.payable===total};
  });
  const sum=fn=>rows.reduce((n,row)=>n+fn(row),0);
  const scores=strategies.map((_,i)=>sum(r=>Number(r.exact[i])));
  return {strategies,scores,calls:strategies.map((_,i)=>sum(r=>r.calls[i])),
    checks:sum(r=>r.checks),full:sum(r=>r.full),fullCalls:sum(r=>r.fullCalls),
    fullExact:sum(r=>Number(r.fullExact)),rows};
}
