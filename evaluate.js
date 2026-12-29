import {benchmark,cases,identity} from './src/benchmark.js';
import {agent} from './src/agent.js';

if(process.argv.includes('--model')) {
  const count=Number(process.argv.find(s=>s.startsWith('--limit='))?.slice(8)??3);
  if(!Number.isInteger(count)||count<1||count>cases.length) throw Error('Use a limit between 1 and '+cases.length);
  const results=[];
  for(const [name,query,id,total] of cases.slice(0,count)){
    try {
      const r=await agent(query);
      results.push({name,query,expected:[id,total],prediction:[identity(r),r.payable],exact:identity(r)===id && total===r.payable,checks:r.checked.length,metrics:r.metrics});
    } catch(e) { results.push({name,query,expected:[id,total],prediction:null,exact:false,error:e.message,metrics:e.metrics??null}); }
  }
  console.log(JSON.stringify({mode:'LLM',model:process.env.MODEL_NAME??null,count,
    failures:results.filter(r=>r.error).length,
    calls:results.reduce((a,r)=>a+(r.metrics?.calls.length??0),0),
    probes:results.reduce((a,r)=>a+(r.metrics?.probes??0),0),passed:results.filter(r=>r.exact).length,results},null,2));
  if(results.some(r=>!r.exact)) process.exitCode=1;
} else {
  const b=benchmark();
  if(process.argv.includes('--json')) console.log(JSON.stringify(b,null,2));
  else {
    console.table(b.strategies.map((policy,i)=>({
      policy, exact:b.scores[i]+'/'+b.rows.length, calls:b.calls[i], probes:[0,0,b.checks][i]
    })));
    console.log('Exhaustive cross-check:',b.fullExact+'/'+b.rows.length,'with',b.fullCalls,'calls and',b.full,'probes.');
    console.log('Controlled fixtures only. No language model invoked.');
  }
  if(b.fullExact!==cases.length || b.scores[2]!==cases.length || b.checks>=b.full) process.exitCode=1;
}
