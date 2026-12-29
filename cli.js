import fs from 'node:fs';
import {createInterface} from 'node:readline';
import {catalog,demos} from './src/catalog.js';
import {run,session,replay} from './src/engine.js';
import {agent} from './src/agent.js';

const args=process.argv.slice(2);
const path=args.find(x=>x.startsWith('--catalog='))?.slice(10);
const data=path?JSON.parse(fs.readFileSync(path,'utf8')):catalog;
const query=args.filter(x=>!x.startsWith('--')).join(' ')||demos[0];
const saved=args.find(x=>x.startsWith('--replay='))?.slice(9);
if(saved) {
  console.log(JSON.stringify(replay(JSON.parse(fs.readFileSync(saved,'utf8'))),null,2));
} else if(args.includes('--interactive')) {
  const s=session(query,data);
  console.log(JSON.stringify({query,actions:['search','compare','checkout','finish']}));
  for await(const line of createInterface({input:process.stdin})) {
    try {
      const {tool,args}=JSON.parse(line);
      console.log(JSON.stringify(s.act(tool,args)));
      if(s.result) break;
    } catch(e) {console.log(JSON.stringify({error:e.message}));}
  }
  process.stdin.pause();
  if(!s.result) process.exitCode=1;
} else {
  const r=args.includes('--model') ? await agent(query,data) : run(query,data,args.includes('--full'));
  console.log(JSON.stringify(r,null,2));
}
