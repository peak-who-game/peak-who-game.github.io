// Runs the game on this computer with a pretend leaderboard. Nothing here reaches the real one.
//   npm start      then open http://localhost:8000
import http from "node:http";
import {readFile} from "node:fs/promises";
import {extname,join,normalize,sep} from "node:path";
import {fileURLToPath} from "node:url";
const ROOT=fileURLToPath(new URL("../",import.meta.url)),BOARD="/pretend-board";
const TYPES={".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".jpg":"image/jpeg"};

export function start(port=8000){
  const rows=new Map();   // "scores/d1/<id>" -> entry, forgotten when the server stops
  const server=http.createServer(async(req,res)=>{
    const send=(code,type,body)=>{res.writeHead(code,{"content-type":type,"cache-control":"no-store"});res.end(req.method==="HEAD"?undefined:body)};
    const json=(code,x)=>send(code,"application/json",JSON.stringify(x));
    try{
      const path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
      if(path.startsWith(BOARD+"/")){
        const at=path.slice(BOARD.length+1).replace(/\.json$/,"");
        if(req.method==="PATCH"&&at===""){
          let text="";for await(const part of req)text+=part;
          const now=Date.now(),entries=Object.entries(JSON.parse(text,(k,v)=>v?.[".sv"]==="timestamp"?now:v));
          for(const [k,v] of entries)rows.set(k,v);
          return json(200,Object.fromEntries(entries));
        }
        if(req.method!=="GET"||!at.startsWith("scores/"))return json(401,{error:"Permission denied"});
        if(rows.has(at))return json(200,rows.get(at));
        const found=[...rows].filter(([k])=>k.startsWith(at+"/")).map(([k,v])=>[k.slice(at.length+1),v]);
        return json(200,found.length?Object.fromEntries(found):null);
      }
      const file=normalize(join(ROOT,path==="/"?"index.html":path)),type=TYPES[extname(file)];
      if(!file.startsWith(ROOT)||file.slice(ROOT.length).split(sep).some(p=>p.startsWith("."))||!type)return send(404,"text/plain","Not found");
      send(200,type,await readFile(file));
    }catch(e){send(e.code==="ENOENT"?404:500,"text/plain",e.code==="ENOENT"?"Not found":"Server error")}
  });
  return new Promise((ok,bad)=>server.once("error",bad).listen(port,"127.0.0.1",()=>ok({server,rows,url:`http://localhost:${server.address().port}`})));
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {url}=await start(+process.env.PORT||8000);
  console.log(`Peak Who test copy: ${url}\nThe leaderboard is pretend and empties when you stop this. Press Ctrl+C to stop.`);
}
