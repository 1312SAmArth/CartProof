import {benchmark,cases,identity} from './src/benchmark.js';
import {agent} from './src/agent.js';
const b=benchmark();
if(process.argv.includes('--model')) {
  const count=Number(process.argv.find(s=>s.startsWith('--limit='))?.slice(8)??3);
  if(!Number.isInteger(count)||count<1||count>cases.length) throw Error('Use a limit between 1 and '+cases.length);
  const results=[];
  for(const [name,query,id,total] of cases.slice(0,count)){
    try {
      const r=await agent(query);
      results.push({name,exact:identity(r)===id && total===r.payable,checks:r.checked.length,metrics:r.metrics});
    } catch(e) { results.push({name,exact:false,error:e.message}); }
  }
  console.log(JSON.stringify({model:process.env.MODEL_NAME,count,passed:results.filter(r=>r.exact).length,results},null,2));
  if(results.some(r=>!r.exact)) process.exitCode=1;
} else {
  if(process.argv.includes('--json')) console.log(JSON.stringify(b,null,2));
  else {
    console.table(['Sticker only','Offers only','All checkouts','Adaptive'].map((policy,i)=>({
      policy, exact:b.scores[i]+'/'+b.rows.length, probes:[0,0,b.full,b.checks][i]
    })));
    console.log('Controlled fixtures only. No language model invoked.');
  }
  if(b.scores[3]!==cases.length || b.scores[2]!==cases.length || b.checks>=b.full) process.exitCode=1;
}
