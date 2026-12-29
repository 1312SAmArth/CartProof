import {createServer} from 'node:http';
import {html} from './build.js';
import {agent,provider} from './src/agent.js';

export function createApp(complete) {
  const page=html(false);
  let busy=false;
  return createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'");
    function json(code,body){
      res.writeHead(code,{'Content-Type':'application/json'});
      res.end(JSON.stringify(body));
    }
    if(!/^(localhost|127\.0\.0\.1):\d+$/.test(req.headers.host||'')) return json(403,{error:'Local hosts only'});
    if(req.method==='GET' && req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}); return res.end(page);
    }
    if(req.method==='GET' && req.url==='/api/config') return json(200,{model:!!complete});
    if(req.method!=='POST'||req.url!=='/api/agent')return json(404,{error:'Unknown route'});
    if(req.headers.origin!=='http://'+req.headers.host || req.headers['content-type']!=='application/json')
      return json(403,{error:'Use the local app'});
    if(!complete)return json(503,{error:'Model disabled'});
    if(busy)return json(429,{error:'Finish the current run first.'});
    busy=true;
    try {
      let raw='';
      req.setEncoding('utf8');
      for await(const part of req){
        raw+=part;
        if(raw.length>150000)return json(413,{error:'Catalog too large'});
      }
      const {query,data}=JSON.parse(raw);
      json(200,await agent(query,data,complete));
    } catch(err) {
      json(422,{error:err.metrics?err.message:'Invalid request or quotes. No recommendation issued.'});
    } finally {busy=false;}
  });
}
if(import.meta.main) {
  const port=Number(process.env.PORT||3030);
  const complete=process.env.MODEL_NAME ? provider() : null;
  createApp(complete).listen(port,'127.0.0.1',()=>console.log('CartProof at http://127.0.0.1:'+port));
}
