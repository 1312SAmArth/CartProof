import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {agent,provider} from '../src/agent.js';
import {demos} from '../src/catalog.js';
import {createApp} from '../server.js';
const script=readFileSync('examples/session.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));
function call({tool,args},id){
  return {id:'call'+id,type:'function',function:{name:tool,arguments:JSON.stringify(args)}};
}
function mock(actions){
  let i=0;
  return async()=>({message:{tool_calls:[call(actions[i],i++)]},tokens:10});
}
async function listen(s,t){
  await new Promise(done=>s.listen(0,'127.0.0.1',done));
  t.after(()=>s.close());
  return 'http://127.0.0.1:'+s.address().port;
}
test('scripted model can correct a premature answer',async()=>{
  const actions=[...script];
  actions.splice(3,0,{tool:'finish',args:{id:'A1'}});
  const r=await agent(demos[0],undefined,mock(actions));
  assert.equal(r.id,'A2');assert.equal(r.metrics.failures,1);
});
test('invented IDs and free text cannot produce a recommendation',async()=>{
  const invalid={tool:'checkout',args:{ids:['ghost']}};
  await assert.rejects(agent(demos[0],undefined,mock([...script.slice(0,2),invalid,invalid,invalid])),/Three invalid/);
  await assert.rejects(agent(demos[0],undefined,async()=>({message:{content:'Buy now'}})),/usable/);
  await assert.rejects(agent(demos[0],undefined,mock(script),2),/limit/);
});
test('local HTTP provider protocol, tool responses and browser server end-to-end',async t=>{
  let i=0;
  const remote=createServer(async(req,res)=>{
    let raw='';for await(const part of req)raw+=part;
    const {messages,tools}=JSON.parse(raw);
    assert.equal(req.url,'/v1/chat/completions');
    assert.equal(tools.length,4);
    if(i)assert.equal(messages.at(-1).role,'tool');
    if(i===3)assert.equal(JSON.parse(messages.at(-1).content)[0].total,7990);
    res.end(JSON.stringify({choices:[{message:{tool_calls:[call(script[i],i++)]}}],usage:{total_tokens:20}}));
  });
  const url=await listen(remote,t);
  const local=await listen(createApp(provider({MODEL_BASE_URL:url+'/v1',MODEL_NAME:'stub'})),t);
  assert.match(await (await fetch(local)).text(),/CartProof/);
  const opts={method:'POST',headers:{origin:local,'content-type':'application/json'},body:JSON.stringify({query:demos[0]})};
  const r=await (await fetch(local+'/api/agent',opts)).json();
  assert.equal(r.payable,7050);assert.equal(r.metrics.tokens,100);
  opts.headers.origin='https://example.org';
  assert.equal((await fetch(local+'/api/agent',opts)).status,403);
});
test('provider errors are explicit and never silently switch policies',async t=>{
  const url=await listen(createServer((_,res)=>{res.writeHead(503);res.end()}),t);
  await assert.rejects(agent(demos[0],undefined,provider({MODEL_BASE_URL:url+'/v1',MODEL_NAME:'stub'})),/503/);
});
