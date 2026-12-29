const $=id=>document.getElementById(id);
const escapeText=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=n=>n===0?'Today':n===1?'Tomorrow':n+' days';
const option=(id,text)=>'<option value="'+escapeText(id)+'">'+escapeText(text)+'</option>';
let data=catalog, ticket=0;
const standalone=/* STANDALONE */true;
$('catalogBtn').innerHTML=icon('box')+'Catalog';
$('lens').innerHTML=icon('search',22);
$('submit').innerHTML='Run agent '+icon('arrow',19);
$('payment').innerHTML=banks.map(b=>option(b,b==='NONE'?'No card':b+' card')).join('');
document.querySelectorAll('.filters label').forEach((el,i)=>{
  el.insertAdjacentHTML('afterbegin',icon(['demo','card','truck','sliders'][i],15));
  el.insertAdjacentHTML('beforeend',icon('down',14));
});
function refreshExamples(){
  const list=data===catalog?demos:data.map(p=>p.product+' '+p.variant);
  $('examples').innerHTML=option('','Try examples')+list.map(q=>option(q,q)).join('');
  $('source').textContent=data===catalog?'Simulated offers':'Imported quotes';
  $('request').value=list[0];
}
function sync(){
  try{
    const r=resolve($('request').value,data);
    $('payment').value=r.card;
    $('deadline').innerHTML=[...new Set([90,0,1,2,3,4,7,r.days])].map(n=>option(n,n===90?'Any delivery':n<2?day(n):'Within '+day(n))).join('');
    $('deadline').value=r.days;
  }catch{}
}
$('request').oninput=sync;
$('examples').onchange=()=>{
  if(!$('examples').value)return;
  $('request').value=$('examples').value;
  $('examples').value='';
  execute();
};
function changeFilter(){
  const q=$('request').value
    .replace(/\b(?:with(?:out)?\s+(?:a\s+)?)?(?:no card|upi|cash only|card|hdfc|icici|sbi|axis)\b/ig,'')
    .replace(/\b(?:within|in|by|delivery in)?\s*(?:today|tomorrow|\d+\s*days?)\b/ig,'')
    .replace(/\s+/g,' ').trim();
  const card=$('payment').value, n=+$('deadline').value;
  $('request').value=q+(card==='NONE'?'':' with '+card)+(n===90?'':n===0?' today':' within '+day(n).replace('Tomorrow','1 day'));
  execute();
}
$('payment').onchange=$('deadline').onchange=changeFilter;
$('strategy').onchange=()=>execute();
$('searchForm').onsubmit=e=>{e.preventDefault();execute()};
function modal(title,body){
  $('dialogTitle').textContent=title;$('dialogBody').innerHTML=body;
  if(!$('dialog').open)$('dialog').showModal();
}
$('close').onclick=()=>$('dialog').close();
function download(name,obj){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function line(title,amount,off=false){
  return `<div class="line"><span>${escapeText(title)}</span><strong class="${off?'off':''}">${off?'− ':''}${money(amount)}</strong></div>`;
}
function receipt(r){
  const w=r.winner;
  if(!w) return `<section class="card empty"><span class="icon warn">${icon('alert')}</span>
  <h2>${r.status==='clarify'?escapeText(r.intent.reason):'No eligible deal'}</h2>
  <p>${r.status==='clarify'?'Try a product below, or edit the request above.':r.estimates.length?'No available checkout meets this budget. Try a higher limit or another card.':'No store can deliver this variant in time. Try a later deadline.'}</p>
  <div class="actions">${(r.intent.options||[]).map((s,i)=>'<button class="outline choose" data-i="'+i+'">'+escapeText(s)+'</button>').join('')}</div></section>`;
  const leader=r.checked.find(o=>o.id===r.estimates[0]?.id);
  const saving=leader?.available && leader.total>w.total ? '<div class="delta">'+money(leader.total-w.total)+' less than '+escapeText(leader.store)+' at checkout</div>':'';
  return `<section class="card deal">
    <div class="head"><h2>Best deal</h2><span class="pill">${icon('check',15)} Checkout verified</span></div>
    <div class="summary"><div class="product">${art(r.kind)}</div><div class="details">
    <h3>${escapeText(r.product)}</h3><small>${escapeText(r.variant)} &nbsp;·&nbsp; ${escapeText(w.store)}</small>
    <div class="price">${money(w.total)}</div><div class="delivery">${icon('truck',16)} ${w.days<2?'Arrives '+day(w.days).toLowerCase():'Arrives in '+day(w.days)}</div>${saving}</div></div>
    <div class="receipt">${line('Listed price',w.base)}${w.discount?line('Coupon · '+w.code,w.discount,true):''}
    ${w.bankOff?line(r.intent.card+' instant discount',w.bankOff,true):''}${line('Delivery & fees',w.fee)}
    ${line('Pay today',w.total)}</div>
    ${w.cashback?'<p class="muted">'+money(w.cashback)+' later cashback excluded</p>':''}</section>`;
}
function step(symbol,title,body,cls=''){
  return `<div class="step"><div class="icon ${cls}">${icon(symbol)}</div><div><b>${escapeText(title)}</b><p>${escapeText(body)}</p></div></div>`;
}
function timeline(r){
  const {intent:t,estimates:a,skipped:s,winner:w}=r;
  const count=a.length+r.late.length;
  let html=r.status==='clarify'?step('search','Clarification required',t.reason,'warn'):
    step('search','Found '+count+' listing'+(count===1?'':'s'),[r.variant,t.budget!==null?(t.strict?'Under ':'Up to ')+money(t.budget):'Any budget',t.card==='NONE'?'No card':t.card,t.days<90?'Within '+t.days+' days':''].filter(Boolean).join(' · '));
  if(a.length)html+=step('tag','Compared eligible offers',a[0].store+' led at '+money(a[0].total)+' before checkout.'+(r.late.length?' Excluded '+r.late.length+' late.':''));
  for(const check of r.trace.filter(x=>x.tool==='checkout').flatMap(x=>x.output)){
    const change=check.issues.find(x=>/rejected|Repriced|Out of stock/.test(x));
    if(change)html+=step('alert',change.includes('rejected')?'Coupon rejected':change.startsWith('Repriced')?'Price changed':'Stock changed',
      check.store+' · '+(change.includes('rejected')?change.split(' ')[0]+' failed. Total is '+money(check.total)+'.':change),'warn');
    else if(check.id===w?.id) html+=step('check','Verified '+check.store,money(w.total)+' including all fees.'+(check.cashback?' Cashback excluded.':''),'good');
  }
  if(w)html+=step('pulse',s.length?'Skipped '+s.length+' remaining '+(s.length===1?'store':'stores'):'Checked all eligible stores',
    s.length?'Best possible remaining total is '+money(Math.min(...s.map(x=>x.floor)))+'. No better deal.':'Lowest verified total wins. Ties favour faster delivery.');
  else if(r.status==='none')html+=step('alert','Stopped without a deal','No verified offer meets every constraint.','warn');
  return `<section class="card trace"><div class="head"><h2>Agent activity</h2><button class="link" id="raw">${icon('code')} Tool calls</button></div>
  ${html}<div class="bottom"><small>${r.checked.length} of ${a.length} checkouts · ${r.metrics?'LLM · '+r.metrics.round+' rounds':r.policy+' policy'}</small><button class="link" id="export">${icon('save',15)} Export trace</button></div></section>`;
}
function comparison(r){
  if(!r.estimates.length&&!r.late.length)return '';
  const rows=r.estimates.map(e=>{
    const c=r.checked.find(v=>v.id===e.id),winner=e.id===r.id;
    const change=c?.issues.find(m=>/rejected|Repriced|Out of stock/.test(m));
    const state=winner?'Best deal':!c?'Skipped':change?.includes('rejected')?'Coupon failed':change?.startsWith('Repriced')?'Repriced':change||(!fits(r.intent,c.total)?'Over budget':'Verified');
    return `<tr class="${winner?'best':''}"><td>${escapeText(e.store)}</td><td>${day(e.days)}</td><td>${money(e.total)}</td>
      <td>${!c?'≥ '+money(e.floor):c.available?'<b>'+money(c.total)+'</b>':'—'}</td>
      <td><span class="pill ${winner?'':change?'warn':'neutral'}">${escapeText(state)}</span></td>
      <td><button class="link info" data-id="${e.id}">Details ${icon('arrow',14)}</button></td></tr>`;
  }).join('');
  return `<section class="table card"><div class="head"><h2>Store comparison</h2><small>≥ means lowest possible price</small></div><div class="scroll"><table><thead><tr><th>Store</th><th>Delivery</th><th>Projected</th><th>Checkout</th><th>Status</th><th>Evidence</th></tr></thead>
  <tbody>${rows}${r.late.map(o=>'<tr><td>'+escapeText(o.store)+'</td><td>'+day(o.days)+'</td><td>—</td><td>—</td><td>Too late</td><td>—</td></tr>').join('')}</tbody></table></div></section>`;
}
function render(r){
  $('results').innerHTML='<div class="grid">'+receipt(r)+timeline(r)+'</div>'+comparison(r);
  $('raw').onclick=()=>modal('Tool calls',r.trace.map((t,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+' · '+t.tool+'</summary><pre>'+escapeText(JSON.stringify(t,null,2))+'</pre></details>').join(''));
  $('export').onclick=()=>download('cartproof-trace.json',r);
  document.querySelectorAll('.choose').forEach(b=>b.onclick=()=>{
    const t=r.intent;
    $('request').value=t.options[+b.dataset.i].replace(' · ',' ')+(t.budget!==null?(t.strict?' under ':' up to ')+t.budget:'')+(t.card==='NONE'?'':' with '+t.card)+(t.days===90?'':' within '+t.days+' days');
    execute();
  });
  document.querySelectorAll('.info').forEach(b=>b.onclick=()=>{
    const e=r.estimates.find(v=>v.id===b.dataset.id), c=r.checked.find(v=>v.id===e.id);
    modal(e.store, '<p>'+(c?'Checkout checked.':'Skipped because its best possible price cannot win under these constraints.')+'</p>'+
      '<p>'+escapeText((c||e).issues.join(' · '))+'</p><h3>Projected offer</h3><pre>'+escapeText(JSON.stringify(e,null,2))+'</pre>'+
      (c?'<h3>Observed checkout</h3><pre>'+escapeText(JSON.stringify(c,null,2))+'</pre>':''));
  });
}
async function execute(){
  const current=++ticket;
  const query=$('request').value.trim(), policy=$('strategy').value;
  sync();$('error').hidden=true;
  try{
    let r;
    if(policy==='model'){
      if(!confirm('Send this request and offer observations to the configured model provider? A run may use up to 12 model requests.')) {
        $('strategy').value='adaptive';
        return execute();
      }
      $('submit').textContent='Checking…';$('submit').disabled=true;
      const res=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,data})});
      r=await res.json();if(!res.ok) throw Error(r.error);
    }else r=run(query,data,policy==='full');
    if(current!==ticket)return;
    r.policy=policy==='full'?'Exhaustive':policy==='model'?'LLM':'Adaptive';
    r.source=data===catalog?'Synthetic catalog':'Imported catalog';
    render(r);
  }catch(e){
    if(current===ticket){$('error').hidden=false;$('error').textContent=e.message;$('results').innerHTML='';}
  }finally{
    if(current===ticket){$('submit').disabled=false;$('submit').innerHTML='Run agent '+icon('arrow',19);}
  }
}
$('catalogBtn').onclick=()=>{
  modal('Offer catalog',`<p>Edit the simulated quotes below or replace them with your own JSON. Changes last until refresh. Use whole rupees and a unique ID per listing. The checkout field records observed exceptions such as a failed code. No stores are contacted.</p>
    <textarea aria-label="Catalog JSON" id="editor" spellcheck="false"></textarea><p id="problem" class="error"></p>
    <div class="actions"><button id="apply" class="primary">Use quotes</button><button id="reset" class="outline">Reset samples</button><button id="json" class="outline">Download JSON</button></div>`);
  $('editor').value=JSON.stringify(data,null,2);
  $('apply').onclick=()=>{
    try{
      data=validateCatalog(JSON.parse($('editor').value));
      refreshExamples();$('dialog').close();show(false);$('strategy').value='adaptive';execute();
    }catch(e){$('problem').textContent=e.message;}
  };
  $('reset').onclick=()=>{data=catalog;refreshExamples();$('dialog').close();show(false);$('strategy').value='adaptive';execute();};
  $('json').onclick=()=>download('offers.json',data);
};
$('about').onclick=()=>modal('How CartProof works',`
  <h3>1. Set a precise target</h3><p>Use a catalog name, variant, one supported card, a rupee limit and a deadline. Try “Nova 12 128 GB under ₹23k with SBI within 2 days”. Under is strict. Up to includes the boundary. Check the interpreted filters before relying on a result. Other preferences may be ignored.</p>
  <h3>2. Compare payable totals</h3><p>Apply a valid coupon before a card offer, then add fees. Future cashback stays separate. A checkout checks the provided record for changes. The default dataset is synthetic. This tool cannot purchase anything.</p>
  <h3>3. Stop when the winner is proven</h3><p>Adaptive mode calculates the lowest possible total per store. A price increase can unlock discounts, so the bound also checks minimum spends. A store is skipped only if even its best case cannot win. Exhaustive mode checks every on-time offer.</p>
  <h3>4. Inspect the evidence</h3><p>Open Tool calls or export a trace. The included policies run locally without a language model. The Node project also supports a tool-calling model. In model mode, your request and tool observations go to the configured provider.</p>`);
function show(lab){
  $('home').hidden=lab;$('evaluation').hidden=!lab;
  $('finder').classList.toggle('active',!lab);$('lab').classList.toggle('active',lab);
  window.scrollTo(0,0);
  if(!lab)return;
  const b=benchmark(), names=['Sticker price','Offers only','Exhaustive','Adaptive'];
  const cell=([id,total])=>id==='?'?'Clarify':id===null?'No deal':id+' · '+money(total);
  $('evaluation').innerHTML=`<div class="intro"><h1>Does verification pay off<span>?</span></h1><button class="outline" id="saveEval">${icon('save')} Export results</button></div>
  <p>Adaptive search used <b>${Math.round(100*(1-b.checks/b.full))}% fewer checkout checks</b> than exhaustive search. Both matched ${b.scores[3]} of ${b.rows.length} labels.</p>
  <div class="metrics">${names.map((n,i)=>'<div class="metric card"><h3>'+n+'</h3><b>'+b.scores[i]+' / '+b.rows.length+'</b><small>'+[0,0,b.full,b.checks][i]+' checkout checks</small></div>').join('')}</div>
  <p>These are deterministic policies on synthetic cases. Each must match the expected store ID and total, or the correct decision to clarify or decline. All use the same request parser. Click a case to replay it on the sample catalog.</p>
  <section class="table card"><div class="head"><h2>Case results</h2><button class="link" id="repeat">Run again ${icon('arrow')}</button></div><div class="scroll"><table><thead><tr><th>Case</th><th>Expected</th>${names.map(n=>'<th>'+n+'</th>').join('')}<th>Probes</th></tr></thead><tbody>
  ${b.rows.map((row,i)=>'<tr><td><button class="link replay" data-index="'+i+'">'+row.name+'</button></td><td>'+cell([row.id,row.total])+'</td>'+row.predictions.map((p,k)=>'<td class="'+(row.exact[k]?'off':'failure')+'">'+(row.exact[k]?'✓ Match':cell(p))+'</td>').join('')+'<td>'+row.checks+' / '+row.full+'</td></tr>').join('')}
  </tbody></table></div></section>`;
  $('repeat').onclick=()=>{show(true);$('repeat').textContent='Recomputed ✓';};
  $('saveEval').onclick=()=>download('cartproof-eval.json',b);
  document.querySelectorAll('.replay').forEach(el=>el.onclick=()=>{
    if(data!==catalog && !confirm('Replace imported quotes with the sample catalog for this replay?'))return;
    data=catalog;refreshExamples();$('request').value=b.rows[+el.dataset.index].query;
    $('strategy').value='adaptive';show(false);execute();
  });
}
$('lab').onclick=()=>show(true);$('finder').onclick=()=>show(false);
refreshExamples();execute();
if(!standalone) fetch('/api/config').then(r=>r.json()).then(c=>{
  if(c.model)$('strategy').insertAdjacentHTML('beforeend',option('model','LLM · external'));
}).catch(()=>{});
