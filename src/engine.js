import { catalog, banks, validateCatalog, normalize, sku } from './catalog.js';

export const money = n => '₹' + n.toLocaleString('en-IN');
export const label = p => p.product + ' · ' + p.variant;
const hasPhrase=(text,phrase)=>(' '+text+' ').includes(' '+phrase+' ');
const removePhrase=(text,phrase)=>(' '+text+' ').replace(' '+phrase+' ',' ').trim();

export const amountPattern=/(?:(?:\b(under|below|less than|up to|max(?:imum)?|budget(?: of| is)?|within|upto|at most)\s*(?:rs\.?|₹|inr)?)|(?:₹|\brs\.?|\binr))\s*(\d(?:[\d,]*\d)?(?:\.\d+)?)\s*(k\b)?(?!\d|\s*days?\b)/g;

// Consume supported constraints and match the remaining product words exactly.
// An unexplained modifier must never silently become a different SKU or cap.
export function resolve(query, data=catalog) {
  if(typeof query !== 'string' || !query.trim() || query.length>400) throw Error('Enter a request of 1–400 characters.');
  const intent={budget:null,strict:false,days:90,card:'NONE'};
  const ask=(reason,options=[])=>({...intent,reason,options});
  let q=query.toLowerCase().trim().replace(/[?!.,]+$/,'');
  const deadlines=[];
  q=q.replace(/\b(?:(?:within|in|by)\s+)?(tomorrow|today|\d+\s*days?)\b/g,(m,d,offset)=>{
    if(offset && /[-.\d]/.test(q[offset-1])) return m;
    deadlines.push(d==='today'?0:d==='tomorrow'?1:parseInt(d,10));
    return ' ';
  });
  if(deadlines.length>1 || deadlines[0]>90) return ask('Use one delivery deadline from 0 to 90 days.');
  intent.days=deadlines[0]??90;
  const amounts=[];
  q=q.replace(amountPattern,(_,limit,number,k)=>{
    const valid=/^(?:\d+|\d{1,3}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,3})?$/.test(number);
    const [whole,frac='']=number.replaceAll(',','').split('.');
    const n=k?Number(whole+frac.padEnd(3,'0')):Number(whole+'.'+frac);
    amounts.push(valid?n:NaN);
    intent.strict=['under','below','less than'].includes(limit);
    return ' ';
  });
  if(amounts.length>1 || !Number.isSafeInteger(amounts[0]??0) || amounts[0]>10000000)
    return ask('Use one whole-rupee limit up to ₹1 crore.');
  intent.budget=amounts[0]??null;
  const cards=[];
  q=q.replace(/\b(?:with\s+)?(?:an?\s+)?(hdfc|icici|sbi|axis|without (?:a )?card|no card|upi|cash only)(?:\s+(?:bank )?(?:credit |debit )?card)?\b/g,(_,card)=>{
    cards.push(banks.includes(card.toUpperCase())?card.toUpperCase():'NONE');
    return ' ';
  });
  if(cards.length>1) return ask('Choose one payment card per comparison.');
  intent.card=cards[0]??'NONE';
  if(/[₹<>=]|[-−]\s*\d+\s*days?/.test(q)) return ask('Check the amount and delivery deadline.');
  const text=normalize(q);
  // Prefer a full product identity, then allow a name or alias if unique.
  const exact=data.filter(p=>sku(p)===text);
  if(exact.length===1)return {...intent,item:exact[0]};
  const candidates=[],related=[];
  for(const p of data){
    const names=[p.product,...(p.aliases||[])].map(normalize).sort((a,b)=>b.length-a.length);
    const name=names.find(n=>hasPhrase(text,n));
    if(!name)continue;
    related.push(p);
    let rest=removePhrase(text,name);
    const variant=normalize(p.variant);
    if(hasPhrase(rest,variant)) rest=removePhrase(rest,variant);
    for(const alias of names) if(hasPhrase(rest,alias)) rest=removePhrase(rest,alias);
    rest=rest.replace(/\b(?:please|find|me|buy|want|need|i|an?|the|for|show|my|using|delivery|delivered|with|payable|now)\b/g,'').trim();
    if(!rest)candidates.push(p);
  }
  if(candidates.length===1) return {...intent,item:candidates[0]};
  if(candidates.length) return ask('Which variant do you need?',candidates.map(label));
  if(!related.length) return ask('Which catalog product should I check?',data.map(label));
  return ask('Check the exact variant and constraints. I could not match every term.',related.map(label));
}

// Every row describes one explicit payment path, including failed attempts.
export function quote(o, card, verify=false) {
  const check = verify ? o.checkout || {} : {};
  const base = check.price ?? o.price, fee = o.fee || 0;
  const issues=[];
  if(check.stock===false) issues.push('Out of stock');
  if(base!==o.price) issues.push('Repriced from '+money(o.price)+' to '+money(base));
  if(check.reject) issues.push(o.coupon.code+' rejected at checkout');
  const alternatives=[];
  for(const coupon of [null,...(o.coupon?[o.coupon]:[])]) {
    const discount=coupon?Math.min(base,coupon.off):0;
    const net=base-discount;
    for(const bank of [null,...(o.bank?[o.bank]:[])]) {
      let reason=null;
      if(coupon && check.reject) reason=coupon.code+' rejected at checkout';
      else if(coupon && base<coupon.min) reason='Coupon minimum '+money(coupon.min)+' missed';
      else if(bank && bank.card!==card) reason=bank.card+' card required';
      else if(bank && coupon && !o.stack) reason='Coupon and card cannot combine';
      else if(bank && net<bank.min) reason='Card minimum '+money(bank.min)+' missed on '+money(net);
      if(reason && !issues.includes(reason)) issues.push(reason);
      const bankOff=bank && !reason?Math.min(bank.cap,Math.floor(net*bank.percent/100)):0;
      alternatives.push({code:coupon?.code??null,card:bank?.card??null,reason,
        discount:reason?0:discount,bankOff,total:reason?null:net-bankOff+fee});
    }
  }
  const best=alternatives.filter(a=>!a.reason).sort((a,b)=>a.total-b.total)[0];
  return {id:o.id,store:o.store,days:o.days,base,fee,cashback:o.cashback||0,
    terms:{coupon:o.coupon??null,bank:o.bank??null,stack:o.stack??false,allowMarkdown:o.allowMarkdown??false},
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
  const source=data===catalog?'Synthetic catalog':'Supplied quotes';
  const snapshot=structuredClone(validateCatalog(data));
  const {item,...intent}=resolve(query,snapshot);
  const trace=[], verified=new Map();
  let found=false, estimates, result;
  const eligible=item?.offers.filter(o=>o.days<=intent.days)||[];
  const rows=()=>[...verified.values()].filter(q=>q.available).sort(rank);
  const current=()=>rows().find(q=>fits(intent,q.total))?.id || null;
  function act(tool, args={}) {
    if(result) throw Error('Already finished');
    if(!args || Array.isArray(args) || typeof args!=='object') throw Error('Expected an argument object');
    const keys={search:[],compare:[],checkout:['ids'],finish:['id']}[tool];
    if(typeof tool!=='string' || !Array.isArray(keys) || Object.keys(args).some(k=>!keys.includes(k))) throw Error('Unknown tool or argument');
    let output;
    if(tool==='search'){
      if(found) throw Error('Search already complete');
      found=true;
      output={...intent, product:item?label(item):null, sku:item?sku(item):null,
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
      result={...output,query,intent,source,sku:item?sku(item):null,snapshot,product:item?.product,variant:item?.variant,kind:item?.kind,
        winner,skipped:pending,estimates:estimates||[],checked:[...verified.values()].sort(rank),
        late:item?.offers.filter(o=>o.days>intent.days).map(({id,store,days})=>({id,store,days}))||[],
        trace};
    }
    trace.push({tool,args:structuredClone(args),output});
    return structuredClone(output);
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
  return {...s.result,policy:exhaustive?'Exhaustive':'Adaptive'};
}

// Re-execute accepted tool calls locally. Only recomputed data is rendered.
// This establishes internal consistency, not merchant authenticity.
export function replay(record) {
  if(!Array.isArray(record?.trace) || !record.trace.length || record.trace.length>23 ||
      !Array.isArray(record.snapshot)) throw Error('Expected a CartProof trace with its quote snapshot.');
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const s=session(record.query,record.snapshot);
  for(const [index,step] of record.trace.entries()){
    const actual=s.act(step.tool,step.args);
    if(!same(actual,step.output)) throw Error('Observation mismatch at step '+(index+1));
  }
  const result=s.result;
  if(!result || Object.keys(result).some(k=>k!=='source' && !same(record[k],result[k])))
    throw Error('Decision or supporting evidence does not match the replay.');
  return {...result,policy:'Replay',source:same(record.snapshot,catalog)?'Synthetic catalog':'Supplied quotes'};
}
