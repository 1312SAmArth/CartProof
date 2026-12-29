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

test('provider failures and malformed envelopes contain no provider or model text',async()=>{
  const secret='secret-value-not-for-logs';
  for(const complete of [
    async()=>{throw Error(secret);},
    async()=>({message:{content:secret,tool_calls:[null]}}),
    async()=>({message:{tool_calls:Array(25).fill(call(script[0],1))}}),
    async()=>({message:{tool_calls:[call(script[0],1),call(script[1],1)]}}),
    async()=>null
  ]){
    await assert.rejects(agent(demos[0],undefined,complete),e=>{
      assert.match(e.message,/No recommendation/);
      assert.equal((e.message+JSON.stringify(e.metrics)).includes(secret),false);
      return true;
    });
  }
  assert.throws(()=>provider({MODEL_BASE_URL:'http://example.com',MODEL_NAME:'stub',MODEL_API_KEY:secret}),/HTTPS/);
  await assert.rejects(agent(demos[0],undefined,mock(script),13),/1 to 12/);
});

test('malformed arguments and unknown function names can recover without leaking free text',async()=>{
  let i=0;
  const secret='DO NOT PRINT';
  const actions=[{...call(script[0],0),function:{name:'search',arguments:secret}},
    call({tool:secret,args:{}},1),...script.map(call)];
  const r=await agent(demos[0],undefined,async()=>({message:{content:secret,tool_calls:[actions[i++]]}}));
  assert.equal(r.metrics.failures,2);
  assert.equal(r.metrics.probes,2);
  assert.equal(JSON.stringify(r).includes(secret),false);
  assert.equal(r.payable,7050);
});

test('batched checkout counts listing probes separately and supports both abstention types',async()=>{
  const batch=[script[0],script[1],{tool:'checkout',args:{ids:['A1','A2']}},script.at(-1)];
  const r=await agent(demos[0],undefined,mock(batch));
  assert.equal(r.metrics.probes,2);
  assert.equal(r.metrics.calls.length,4);
  const finish={tool:'finish',args:{id:null}};
  assert.equal((await agent('Nova 12',undefined,mock([script[0],finish]))).status,'clarify');
  assert.equal((await agent('headphones today',undefined,mock([script[0],script[1],finish]))).status,'none');
});

test('experiment runner counts a provider failure and preserves calls made before it',async t=>{
  const {spawn}=await import('node:child_process');
  let count=0;
  const url=await listen(createServer((req,res)=>{
    req.resume();
    if(count++===0)res.end(JSON.stringify({choices:[{message:{tool_calls:[call(script[0],1)]}}]}));
    else {res.writeHead(503);res.end('do not log this');}
  }),t);
  const child=spawn(process.execPath,['evaluate.js','--model','--limit=2'],{
    env:{MODEL_BASE_URL:url+'/v1',MODEL_NAME:'test'}
  });
  let out='';
  child.stdout.on('data',chunk=>out+=chunk);
  assert.equal(await new Promise(resolve=>child.on('close',resolve)),1);
  const report=JSON.parse(out);
  assert.equal(report.mode,'LLM');
  assert.equal(report.failures,2);
  assert.equal(report.passed,0);
  assert.equal(report.calls,1);
  assert.equal(report.probes,0);
  assert.ok(!out.includes('do not log this'));
});
