import { catalog, banks, validateCatalog } from './catalog.js';

export const money = n => '₹' + n.toLocaleString('en-IN');
export const label = p => p.product + ' · ' + p.variant;
const normal = s => s.toLowerCase().replace(/(\d)\s+gb\b/g,'$1gb').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const includes = (text, phrase) => (' '+text+' ').includes(' '+normal(phrase)+' ');

export function resolve(query, data=catalog) {
  if(typeof query !== 'string' || !query.trim() || query.length>400) throw Error('Enter a request of 1–400 characters.');
  const q = query.toLowerCase().replace(/,/g,'');
  const text = normal(q);
  const cap = q.match(/\b(under|below|less than|up to|max(?:imum)?|budget(?: of)?|within|upto|at most|budget is)\s*(?:rs\.?|₹|inr)?\s*(\d+(?:\.\d+)?)\s*(k\b)?(?!\d|\s*days?\b)/i);
  const rupees = q.match(/(?:₹|\brs\.?|\binr)\s*(\d+(?:\.\d+)?)\s*(k\b)?/);
  const budget = cap ? Math.round(+cap[2]*(cap[3]?1000:1)) : rupees ? Math.round(+rupees[1]*(rupees[2]?1000:1)) : null;
  const strict = !!cap && ['under','below','less than'].includes(cap[1]);
  const days = /\btomorrow\b/.test(q) ? 1 : /\btoday\b/.test(q) ? 0 : Number(q.match(/\b(\d+)\s*days?\b/)?.[1] ?? 90);
  const cards=banks.slice(0,-1).filter(b=>includes(text,b));
  const card= /\b(no card|without|upi|cash only)\b/.test(q) ? 'NONE' : cards[0] || 'NONE';
  const intent = {budget,strict,days,card};
  const ask = reason => ({...intent, reason, options:data.map(label)});
  if(!Number.isSafeInteger(budget??0) || (budget??0)>10000000 || days>90) return ask('Use a budget up to ₹1 crore and a deadline of 0–90 days.');
  if(cards.length>1) return ask('Choose one payment card per comparison.');
  let matches = data.filter(p=>includes(text,p.product));
  if(!matches.length) matches=data.filter(p=>(p.aliases||[]).some(a=>includes(text,a)));
  if(!matches.length) return ask('Which catalog product should I check?');
  const specified = matches.filter(p=>includes(text,p.variant));
  if(specified.length) matches=specified;
  const variants = text.match(/\b(?:\d+gb|uk ?\d+|black|white|graphite|silver|blue|red|pink|green|gold)\b/g)||[];
  matches=matches.filter(p=>variants.every(v=>includes(normal(p.product+' '+p.variant),v)));
  if(!matches.length) return ask('That variant is unavailable. Select an exact match.');
  if(matches.length!==1) return {...intent,reason:'Which variant do you need?',options:matches.map(label)};
  return {...intent, item:matches[0]};
}

// Price after coupon determines bank eligibility. A fractional rupee of bank
// discount is rounded down. Shipping does not earn a discount.
export function quote(o, card, verify=false) {
  const check = verify ? o.checkout || {} : {};
  const base = check.price ?? o.price, fee = o.fee || 0;
  const issues=[];
  if (check.stock===false) issues.push('Out of stock');
  if (base!==o.price) issues.push('Repriced from '+money(o.price)+' to '+money(base));
  if (check.reject && o.coupon) issues.push(o.coupon.code+' rejected at checkout');
  if (o.coupon && base<o.coupon.min) issues.push('Coupon minimum '+money(o.coupon.min)+' missed');
  if(o.bank && o.bank.card!==card) issues.push(o.bank.card+' card required for bank offer');
  const validCoupon=o.coupon && !check.reject && base>=o.coupon.min;
  const alternatives=[];
  for(const use of validCoupon ? [false,true] : [false]) {
    const discount = use ? Math.min(base,o.coupon.off) : 0;
    const rest = base-discount;
    const eligible=o.bank && o.bank.card===card && rest>=o.bank.min && (!use || o.stack);
    const bankOff=eligible ? Math.min(o.bank.cap,Math.floor(rest*o.bank.percent/100)) : 0;
    alternatives.push({code:use ? o.coupon.code:null, discount, bankOff, total:rest-bankOff+fee});
  }
  if(validCoupon && o.bank?.card===card) {
    if(!o.stack) issues.push('Coupon and card cannot combine');
    else if(base-o.coupon.off < o.bank.min) issues.push('Coupon would miss card minimum');
  }
  const best=alternatives.sort((a,b)=>a.total-b.total)[0];
  return {id:o.id,store:o.store,days:o.days,base,fee,cashback:o.cashback||0,
    ...best,issues,available:check.stock!==false,verified:verify, alternatives};
}
export const rank=(a,b)=>a.total-b.total || a.days-b.days || (a.id<b.id?-1:a.id>b.id?1:0);
export const fits=(intent,v)=>intent.budget===null || (intent.strict?v<intent.budget:v<=intent.budget);

// Catalog contract: base price cannot decrease unless the feed flags a markdown.
// For each combination, the cheapest attainable price is at the first eligible
// base. Beyond it, discount rises by at most one rupee per rupee of price.
export function lowerBound(o, card) {
  const base = o.allowMarkdown ? 0 : o.price;
  let floor = base;
  for (const c of [null, ...(o.coupon?[o.coupon]:[])]) {
    const net=Math.max(0,Math.max(base,c?.min||0)-(c?.off||0));
    floor=Math.min(floor,net);
    if(o.bank?.card===card && (!c || o.stack)) {
      const start=Math.max(net,o.bank.min);
      floor=Math.min(floor,start-Math.min(o.bank.cap,Math.floor(start*o.bank.percent/100)));
    }
  }
  return floor+(o.fee||0);
}

export function session(query, data=catalog) {
  const {item,...intent}=resolve(query, validateCatalog(data));
  const trace=[], verified=new Map();
  let found=false, estimates, result;
  const eligible=item?.offers.filter(o=>o.days<=intent.days)||[];
  const rows=()=>[...verified.values()].filter(q=>q.available).sort(rank);
  const current=()=>rows().find(q=>fits(intent,q.total))?.id || null;
  function act(tool, args={}) {
    if(result) throw Error('Already finished');
    if(!args || Array.isArray(args) || typeof args!=='object') throw Error('Expected an argument object');
    const keys={search:[],compare:[],checkout:['ids'],finish:['id']}[tool];
    if(!Array.isArray(keys) || Object.keys(args).some(k=>!keys.includes(k))) throw Error('Unknown tool or argument');
    let output;
    if(tool==='search'){
      if(found) throw Error('Search already complete');
      found=true;
      output={...intent, product:item?label(item):null,
        offers:item?.offers.map(({id,store,days,price})=>({id,store,days,price}))||[]};
    } else if(!found) throw Error('Search first');
    else if(tool==='compare'){
      if(!item || estimates) throw Error('No new comparison available');
      estimates=eligible.map(o=>({...quote(o,intent.card),floor:lowerBound(o,intent.card)})).sort(rank);
      output=estimates;
    } else if(tool==='checkout'){
      const ids=args.ids;
      if(!estimates || !Array.isArray(ids) || !ids.length || ids.length>20 || new Set(ids).size!==ids.length ||
        ids.some(id=>verified.has(id) || !eligible.some(o=>o.id===id))) throw Error('Use unchecked IDs from compare');
      output=ids.map(id=>quote(eligible.find(o=>o.id===id),intent.card,true));
      output.forEach(q=>verified.set(q.id,q));
    } else {
      const pending=(estimates||[]).filter(q=>!verified.has(q.id));
      const incumbent=rows()[0];
      const unsafe=pending.some(q=>fits(intent,q.floor) &&
        (!incumbent || rank({...q,total:q.floor},incumbent)<0));
      if(item && (!estimates || unsafe)) throw Error('An unchecked offer could still win. Check its ID.');
      if(!Object.hasOwn(args,'id') || args.id!==current()) throw Error('Unsupported decision. Recheck verified payable totals, budget and ties.');
      const winner=rows().find(q=>q.id===args.id) || null;
      output={status:!item?'clarify':winner?'deal':'none',id:args.id,payable:winner?.total??null};
      result={...output,query,intent,product:item?.product,variant:item?.variant,kind:item?.kind,
        winner,skipped:pending,estimates:estimates||[],checked:[...verified.values()].sort(rank),
        late:item?.offers.filter(o=>o.days>intent.days).map(({id,store,days})=>({id,store,days}))||[],
        trace};
    }
    trace.push({tool,args,output});
    return output;
  }
  return {act,get result(){return result;}};
}

export function run(query, data=catalog, exhaustive=false) {
  const s=session(query,data);
  const match=s.act('search');
  let winner=null;
  if(match.product) {
    const offers=s.act('compare');
    const queue=offers.map(q=>({...q,total:q.floor})).sort(rank);
    for(const candidate of queue) {
      if(!exhaustive && (!fits(match,candidate.total) || (winner && rank(candidate,winner)>=0))) break;
      const [actual]=s.act('checkout',{ids:[candidate.id]});
      if(actual.available && fits(match,actual.total) && (!winner || rank(actual,winner)<0)) winner=actual;
    }
  }
  s.act('finish',{id:winner?.id??null});
  return s.result;
}
