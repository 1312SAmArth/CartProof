const $=id=>document.getElementById(id);
const escapeText=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=n=>n===0?'Today':n===1?'Tomorrow':n+' days';
const option=(id,text)=>'<option value="'+escapeText(id)+'">'+escapeText(text)+'</option>';
let data=catalog, ticket=0;
const standalone=/* STANDALONE */true;
$('catalogBtn').innerHTML=icon('box')+'Catalog';
$('about').innerHTML=icon('help',22);
$('lens').innerHTML=icon('search',22);
$('submit').innerHTML='Run agent '+icon('arrow',19);
$('payment').innerHTML=banks.map(b=>option(b,b==='NONE'?'No card':b+' card')).join('');
document.querySelectorAll('.filters label').forEach((el,i)=>{
  el.insertAdjacentHTML('afterbegin',icon(['demo','card','truck','sliders'][i],15));
  el.insertAdjacentHTML('beforeend',icon('down',14));
});
function refreshExamples(){
  const list=data===catalog?demos:data.map(p=>p.product+' '+p.variant);
  $('examples').innerHTML=option('','Try an example')+list.map(q=>option(q,q)).join('');
  $('source').textContent=data===catalog?'Synthetic offers':'Imported quotes';
  $('request').value=list[0];
}
function resizeRequest(){
  const el=$('request');
  el.style.height='auto';
  el.style.height=el.scrollHeight+'px';
}
window.addEventListener('resize',resizeRequest);
document.fonts.ready.then(resizeRequest);
$('request').onkeydown=e=>{
  if(e.key==='Enter' && !e.isComposing){e.preventDefault();$('searchForm').requestSubmit();}
};
$('budget').onclick=()=>{
  const t=resolve($('request').value.trim()||'?',data);
  modal('Edit payable limit',`<p>Under excludes the amount. Up to includes it. Cashback paid later never reduces this limit.</p>
    <form id="limitForm">
      <select aria-label="Budget type" id="bound"><option value="under">Under</option><option value="up to">Up to</option></select>
      <input aria-label="Rupee amount" required id="amount" type="number" min="0" step="1" max="10000000">
      <button type="submit" class="primary">Apply</button>
    </form><button id="clearAmount" class="link">Remove limit</button>`);
  $('amount').value=t.budget??'';
  $('bound').value=t.strict?'under':'up to';
  function update(limit){
    const base=$('request').value.replace(new RegExp(amountPattern,'gi'),' ').replace(/\s+/g,' ').trim();
    $('request').value=base+limit;$('dialog').close();execute();
  }
  $('limitForm').onsubmit=e=>{e.preventDefault();update(' '+$('bound').value+' '+money(Number($('amount').value)));};
  $('clearAmount').onclick=()=>update('');
  $('amount').focus();$('amount').select();
};
function sync(){
  resizeRequest();
  try{
    const r=resolve($('request').value.trim()||'?',data);
    $('budget').innerHTML=icon('coin',14)+(r.budget===null?'Any budget':(r.strict?'Under ':'Up to ')+money(r.budget))+icon('down',14);
    $('payment').value=r.card;
    $('deadline').innerHTML=[...new Set([90,0,1,2,3,4,7,r.days])].map(n=>option(n,n===90?'Any delivery':n<2?day(n):'Within '+day(n))).join('');
    $('deadline').value=r.days;
  }catch{}
}
$('request').oninput=()=>{
  ++ticket;
  sync();$('draft').hidden=false;$('results').replaceChildren();$('error').hidden=true;
  $('submit').disabled=false;$('submit').innerHTML='Run agent '+icon('arrow',19);
};
$('examples').onchange=()=>{
  if(!$('examples').value)return;
  $('request').value=$('examples').value;
  $('examples').value='';
  execute();
};
function changeFilter(event){
  let q=$('request').value;
  if(event.target.id==='payment'){
    const card=$('payment').value;
    q=q.replace(/\b(?:with\s+)?(?:an?\s+)?(?:hdfc|icici|sbi|axis|without (?:a )?card|no card|upi|cash only)(?:\s+(?:bank )?(?:credit |debit )?card)?\b/ig,' ');
    if(card!=='NONE')q+=' with '+card;
  }else{
    const n=+$('deadline').value;
    q=q.replace(/\b(?:(?:within|by|in)\s+)?(?:today|tomorrow|\d+\s*days?)\b/ig,' ');
    if(n<90)q+=n===0?' today':' within '+n+(n===1?' day':' days');
  }
  $('request').value=q.replace(/\s+/g,' ').trim();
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
    <h2>${r.status==='clarify'?escapeText(r.intent.reason):'No verified deal'}</h2>
    <p>${r.status==='clarify'?(r.intent.options.length?'Select a catalog variant below or edit your request.':'Edit your request and run the agent again.'):
    r.estimates.length?'No available offer meets every constraint. Try another card, increase the limit or allow more time.':'No store can deliver this variant in time. Try a later deadline.'}</p>
    <div class="actions">${(r.intent.options||[]).map((s,i)=>'<button class="outline choose" data-i="'+i+'">'+escapeText(s)+'</button>').join('')}</div></section>`;
  const leader=r.checked.find(o=>o.id===r.estimates[0]?.id);
  const saving=leader?.available && leader.total>w.total ? '<div class="delta">'+money(leader.total-w.total)+' less than '+escapeText(leader.store)+' at checkout</div>':'';
  const bank=w.terms.bank;
  return `<section class="card deal">
    <div class="head"><h2>Best offer</h2><span class="pill">${icon('shield',16)} Checkout verified</span></div>
    <div class="summary"><div class="product">${art(r.kind)}</div><div class="details">
    <h3>${escapeText(r.product)}</h3><small>${escapeText(r.variant)} &nbsp;·&nbsp; ${escapeText(w.store)}</small>
    <div class="price">${money(w.total)}</div><div class="delivery">${icon('truck',17)} ${w.days<2?'Arrives '+day(w.days).toLowerCase():'Arrives in '+day(w.days)}</div>${saving}</div></div>
    <div class="receipt">${line('Item price',w.base)}${w.discount?line('Coupon · '+w.code,w.discount,true):''}
    ${w.bankOff?line(r.intent.card+' · '+bank.percent+'% of '+money(w.base-w.discount)+(w.bankOff===bank.cap?' (capped)':''),w.bankOff,true):''}${line('Delivery & fees',w.fee)}
    ${line('Payable now',w.total)}</div>
    ${w.cashback?'<p class="muted">'+money(w.cashback)+' cashback later · excluded from payable total</p>':''}</section>`;
}
function step(symbol,title,body,cls=''){
  return `<div class="step"><div class="icon ${cls}">${icon(symbol,18)}</div><div><b>${escapeText(title)}</b><p>${escapeText(body)}</p></div></div>`;
}
function timeline(r){
  const {intent:t,estimates:a,skipped:s,winner:w}=r;
  const count=a.length+r.late.length;
  let html=r.status==='clarify'?step('search','Clarification required',t.reason,'warn'):
    step('search','Found '+count+' listing'+(count===1?'':'s'),[r.variant,t.budget!==null?(t.strict?'Under ':'Up to ')+money(t.budget):'Any budget',t.card==='NONE'?'No card':t.card,t.days<90?day(t.days):'Any delivery'].join(' · '));
  if(a.length)html+=step('tag','Compared eligible offers',a[0].store+' led at '+money(a[0].total)+' before checkout.'+(r.late.length?' Excluded '+r.late.length+' late.':''));
  for(const c of r.trace.filter(x=>x.tool==='checkout').flatMap(x=>x.output)){
    const changed=c.issues.filter(x=>/rejected at checkout|^Repriced|^Out of stock/.test(x));
    if(changed.length)html+=step('alert',!c.available?'Out of stock':changed[0].startsWith('Repriced')?'Price changed':'Coupon rejected',
      c.store+' · '+changed.map(x=>x.replace(' rejected at checkout',' failed')).join(' · ')+(c.available?'. Total now '+money(c.total)+'.':''),'warn');
    if(c.id===w?.id) html+=step('check','Verified '+c.store,money(w.total)+' payable now, including fees.'+(c.cashback?' Cashback excluded.':''),'good');
    else if(!changed.length)html+=step('card','Checked '+c.store,money(c.total)+(fits(t,c.total)?' including fees.':' exceeds the limit.'));
  }
  if(w)html+=step('shield',s.length?'Skipped '+s.length+' remaining '+(s.length===1?'store':'stores'):'Checked all eligible stores',
    s.length?'None could beat '+money(w.total)+'. Lowest possible total was '+money(Math.min(...s.map(x=>x.floor)))+'.':'Lowest total wins, then delivery speed and listing ID.','good');
  else if(r.status==='none')html+=step('alert','Stopped without a deal','No verified offer meets every constraint.','warn');
  return `<section class="card trace"><div class="head"><h2>Agent activity</h2><button class="link" id="replay">${icon('replay',15)} Replay</button></div>
    <div id="steps">${html}</div><div class="bottom"><button class="link" id="raw">${icon('code')} Tool calls (${r.trace.length})</button><button class="link" id="export">${icon('save',16)} Export trace</button></div></section>`;
}
function merchant(store){
  const color=({'EchoMart':'#df652d','PixelCart':'#6251db','AudioBay':'#2072cf','Volt Store':'#137a5c','Urban HiFi':'#343944'})[store];
  return '<span class="merchant" style="background:'+(typeof color==='string'?color:'#586574')+'">'+escapeText(store[0].toUpperCase())+'</span>'+escapeText(store);
}
function comparison(r){
  if(!r.estimates.length&&!r.late.length)return '';
  const rows=r.estimates.map(e=>{
    const c=r.checked.find(v=>v.id===e.id),winner=e.id===r.id;
    const change=c?.issues.find(m=>/rejected at checkout|^Repriced|^Out of stock/.test(m));
    const state=winner?'Best offer':!c?(!fits(r.intent,e.floor)?'Over budget':'Skipped'):change?.includes('rejected')?'Coupon failed':change?.startsWith('Repriced')?'Repriced':change||(!fits(r.intent,c.total)?'Over budget':'Verified');
    return `<tr class="${winner?'best':''}"><td>${merchant(e.store)}</td><td>${day(e.days)}</td><td>${money(e.total)}</td>
      <td>${!c?'≥ '+money(e.floor):c.available?'<b>'+money(c.total)+'</b>':'—'}</td>
      <td><span class="pill ${winner?'':change?'warn':'neutral'}">${escapeText(state)}</span></td>
      <td><button class="link info" data-id="${e.id}">Details ${icon('chevron',14)}</button></td></tr>`;
  }).join('');
  return `<section class="table card"><div class="head"><h2>Store comparison</h2><small>${r.checked.length} of ${r.estimates.length} eligible listings checked</small></div><div class="scroll"><table><thead><tr><th>Store</th><th>Delivery</th><th>Projected</th><th>Checkout</th><th>Status</th><th>Evidence</th></tr></thead>
  <tbody>${rows}${r.late.map(o=>'<tr><td>'+merchant(o.store)+'</td><td>'+day(o.days)+'</td><td>—</td><td>—</td><td>Too late</td><td>—</td></tr>').join('')}</tbody></table></div>
  ${r.skipped.length?'<p class="muted note">≥ shows a guaranteed lower bound for a skipped checkout.</p>':''}</section>`;
}
function pathsFor(q,title){
  return '<h3>'+title+'</h3><p>Item '+money(q.base)+' · Fees '+money(q.fee)+' · Cashback later '+money(q.cashback)+'</p>'+
    q.alternatives.map(a=>'<div class="line"><span>'+escapeText([a.code,a.card].filter(Boolean).join(' + ')||'No discounts')+'</span><span>'+
      (a.reason?escapeText(a.reason):money(q.base)+' − '+money(a.discount)+' − '+money(a.bankOff)+' + '+money(q.fee)+' = <b>'+money(a.total)+'</b>')+'</span></div>').join('');
}
function render(r){
  $('results').innerHTML='<div class="grid">'+receipt(r)+timeline(r)+'</div>'+comparison(r);
  $('raw').onclick=()=>modal('Tool calls','<p>'+r.policy+' · '+r.source+' · '+r.checked.length+' checkout probes</p>'+
    r.trace.map((t,i)=>'<details '+(i===0?'open':'')+'><summary>'+ (i+1)+' · '+t.tool+'</summary><pre>'+escapeText(JSON.stringify(t,null,2))+'</pre></details>').join('')+
    (r.metrics?'<details><summary>Model usage and failed calls</summary><pre>'+escapeText(JSON.stringify(r.metrics,null,2))+'</pre></details>':''));
  $('export').onclick=()=>download('cartproof-trace.json',r);
  $('replay').onclick=()=>{
    const verified=replay(r);
    const steps=[...document.querySelectorAll('.step')];
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      steps.forEach((node,i)=>node.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:300,delay:i*280,fill:'backwards'}));
    $('replay').innerHTML=icon('check',16)+' Matched '+verified.trace.length+' calls';
  };
  document.querySelectorAll('.choose').forEach(b=>b.onclick=()=>{
    const t=r.intent;
    $('request').value=t.options[+b.dataset.i].replace(' · ',' ')+(t.budget!==null?(t.strict?' under ':' up to ')+t.budget:'')+(t.card==='NONE'?'':' with '+t.card)+(t.days===90?'':' within '+t.days+' days');
    execute();
  });
  document.querySelectorAll('.info').forEach(b=>b.onclick=()=>{
    const e=r.estimates.find(v=>v.id===b.dataset.id), c=r.checked.find(v=>v.id===e.id), bank=e.terms.bank;
    modal(e.store+' · '+e.id, '<p>'+(c?'Checkout checked.':'Skipped. Even at '+money(e.floor)+', this listing cannot win within the constraints.')+'</p>'+
      '<p>'+escapeText((c||e).issues.join(' · '))+'</p>'+
      (bank?'<p>'+bank.card+' takes '+bank.percent+'% off the post-coupon amount, rounded down. Minimum '+money(bank.min)+', cap '+money(bank.cap)+'.</p>':'')+
      pathsFor(e,'Projected combinations')+(c?pathsFor(c,c.available?'Checkout combinations':'Sold out · amounts unavailable to buy'):'')+
      '<details><summary>Terms and observations</summary><pre>'+escapeText(JSON.stringify({projected:e,observed:c},null,2))+'</pre></details>');
  });
}
async function execute(){
  const current=++ticket;
  const query=$('request').value.trim(), policy=$('strategy').value;
  sync();$('error').hidden=true;$('draft').hidden=true;$('results').replaceChildren();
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
    r.source=data===catalog?'Synthetic catalog':'Supplied quotes';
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
  <h3>1. Set a precise target</h3><p>Use a catalog name, variant, one supported card, a rupee limit and a deadline. Try “Nova 12 128 GB under ₹23k with SBI within 2 days”. Under is strict. Up to includes the boundary. Check the interpreted filters before relying on a result. Omitted limits mean any price or up to 90 days. Use only catalog terms and supported filters.</p>
  <h3>2. Compare payable totals</h3><p>Apply a valid coupon before a card offer, then add fees. Future cashback stays separate. A checkout checks the provided record for changes. The default dataset is synthetic. This tool cannot purchase anything.</p>
  <h3>3. Stop when the winner is proven</h3><p>Adaptive mode calculates the lowest possible total per store. A price increase can unlock discounts, so the bound also checks minimum spends. A store is skipped only if even its best case cannot win. Exhaustive mode checks every on-time offer.</p>
  <h3>4. Inspect the evidence</h3><p>Replay checks every accepted call again offline. Export trace includes the request and entire quote snapshot. Use Replay a trace file to check a saved run. Keep personal details out of these files. The included policies run locally without a language model. The Node project also supports a tool-calling model. In model mode, your request and tool observations go to the configured provider.</p>`);
function show(lab){
  $('home').hidden=lab;$('evaluation').hidden=!lab;
  $('finder').classList.toggle('active',!lab);$('lab').classList.toggle('active',lab);
  window.scrollTo(0,0);
  if(!lab){resizeRequest();return;}
  const b=benchmark(), names=b.strategies;
  const cell=([id,total])=>id==='?'?'Clarify':id===null?'No deal':id+' · '+money(total);
  $('evaluation').innerHTML=`<div class="intro"><h1>Does verification pay off<span>?</span></h1><button class="outline" id="saveEval">${icon('save')} Export results</button></div>
  <p>Adaptive search used <b>${Math.round(100*(1-b.checks/b.full))}% fewer checkout probes</b> than exhaustive search. Exhaustive verification matched ${b.fullExact} of ${b.rows.length} labels with ${b.full} probes.</p>
  <div class="metrics">${names.map((n,i)=>'<div class="metric card"><h3>'+n+'</h3><b>'+b.scores[i]+' / '+b.rows.length+'</b><small>'+b.calls[i]+' tool calls · '+[0,0,b.checks][i]+' checkout probes</small></div>').join('')}</div>
  <p>These are offline policies on synthetic cases. No model was run. The final column compares adaptive probes with an exhaustive reference. Each must match the expected store ID and total, or the correct decision to clarify or decline. All use the same request parser. Click a case to replay it on the sample catalog.</p>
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
$('importTrace').onclick=()=>$('traceFile').click();
$('traceFile').onchange=async()=>{
  const file=$('traceFile').files[0];if(!file)return;
  $('traceFile').value='';
  try{
    if(file.size>5000000)throw Error();
    const r=replay(JSON.parse(await file.text()));
    ++ticket;
    data=r.source==='Synthetic catalog'?catalog:r.snapshot;
    refreshExamples();show(false);
    $('strategy').value='adaptive';
    $('request').value=r.query;sync();
    $('submit').disabled=false;$('submit').innerHTML='Run agent '+icon('arrow',19);
    $('draft').hidden=$('error').hidden=true;
    render(r);$('replay').click();
  }catch{modal('Replay failed','<p>Use an unmodified CartProof JSON export under 5 MB. The file could not be verified.</p>');}
};
