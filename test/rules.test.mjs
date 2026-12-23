// Tries to cheat the leaderboard, against database.rules.json in Google's own database emulator.
// Needs Java. The emulator is downloaded once into .cache. The real database is never contacted.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {createServer} from "node:net";
import {mkdirSync,existsSync,readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const JAR_URL="https://storage.googleapis.com/firebase-preview-drop/emulator/firebase-database-emulator-v4.11.2.jar";
const JAR_SHA="b70d99344caf17c98b6f910fa8f6edf32a7c016cb1035e8915f70d38901eb97f";
const at=f=>fileURLToPath(new URL("../"+f,import.meta.url)),sha=b=>createHash("sha256").update(b).digest("hex");
const NOW={".sv":"timestamp"},owner={authorization:"Bearer owner"},key=c=>c.repeat(32);
let base,emulator,count=0;
const url=p=>`${base}/${p}.json?ns=test`;
const newId=()=>sha("id"+count++).slice(0,24);
const freePort=()=>new Promise(ok=>{const s=createServer().listen(0,"127.0.0.1",()=>{const {port}=s.address();s.close(()=>ok(port))})});

before(async()=>{
  const jar=at(".cache/database-emulator.jar");
  if(!existsSync(jar)||sha(readFileSync(jar))!==JAR_SHA){
    const r=await fetch(JAR_URL);assert.ok(r.ok,"could not download the emulator");const b=Buffer.from(await r.arrayBuffer());
    assert.equal(sha(b),JAR_SHA,"the downloaded emulator is not the expected file");mkdirSync(at(".cache"),{recursive:true});writeFileSync(jar,b);
  }
  const port=await freePort();base=`http://127.0.0.1:${port}`;
  emulator=spawn("java",["-jar",jar,"--host","127.0.0.1","--port",String(port)],{stdio:"ignore"});
  let gone;emulator.once("error",e=>gone=e);emulator.once("exit",c=>gone??=Error("the emulator stopped, code "+c));
  for(let i=0;;i++){if(gone)throw gone;try{await fetch(base);break}catch(e){if(i>100)throw e;await new Promise(r=>setTimeout(r,200))}}
  const r=await fetch(url(".settings/rules"),{method:"PUT",headers:owner,body:readFileSync(at("database.rules.json"))});
  assert.equal(r.status,200,"Firebase would reject database.rules.json: "+await r.text());
});
after(()=>emulator?.kill());

const save=async(id,row,s,n=1)=>(await fetch(`${base}/.json?ns=test`,{method:"PATCH",body:JSON.stringify({[`scores/d${n}/${id}`]:{n,at:NOW,...row},[`proof/d${n}/${id}`]:{s,t:NOW}})})).status;
const noKey=async(id,row,n=1)=>(await fetch(url(`scores/d${n}/${id}`),{method:"PUT",body:JSON.stringify({n,at:NOW,...row})})).status;
const row=async id=>(await fetch(url(`scores/d1/${id}`))).json();
const YES=200,NO=401,playing={name:"Ann",guesses:0,ms:0},solved={name:"Ann",guesses:4,ms:90000};

test("a player can join, finish and change their name",async()=>{
  const id=newId();
  assert.equal(await save(id,playing,key("1")),YES);
  assert.equal(await save(id,solved,key("1")),YES);
  assert.equal(await save(id,{...await row(id),name:"Anna"},key("1")),YES);
  assert.equal((await row(id)).name,"Anna");
});
test("a finished score can't be improved, even by its owner",async()=>{
  const id=newId();await save(id,solved,key("1"));
  assert.equal(await save(id,{...await row(id),guesses:1},key("1")),NO);
  assert.equal(await save(id,{...await row(id),ms:1},key("1")),NO);
});
test("nobody else can finish, rename or delete your entry",async()=>{
  const a=newId(),b=newId();await save(a,playing,key("1"));await save(b,solved,key("1"));
  assert.equal(await save(a,{...playing,guesses:9},key("2")),NO);
  assert.equal(await noKey(a,{...playing,guesses:9}),NO);
  assert.equal(await save(b,{...await row(b),name:"Rude"},key("2")),NO);
  assert.equal((await fetch(url(`scores/d1/${b}`),{method:"DELETE"})).status,NO);
});
test("every entry needs a private key",async()=>assert.equal(await noKey(newId(),solved),NO));
test("finishing late can't be passed off as on time",async()=>{
  const id=newId();await save(id,playing,key("1"));const {at}=await row(id);await new Promise(r=>setTimeout(r,20));
  assert.equal(await save(id,{...solved,at},key("1")),NO);
  assert.equal(await save(id,solved,key("1")),YES);
});
test("impossible entries are refused",async()=>{
  assert.equal(await save(newId(),solved,key("1"),99999),NO,"future day");
  for(const bad of[{guesses:10},{guesses:1.5},{guesses:-1},{ms:-1},{ms:86400001},{name:""},{name:"x".repeat(21)},{name:"<b>"},{extra:1}])
    assert.equal(await save(newId(),{...solved,...bad},key("1")),NO,JSON.stringify(bad));
});
test("private keys and the full list of days can't be read",async()=>{
  for(const p of["proof","proof/d1","scores",""])assert.equal((await fetch(url(p))).status,NO,p||"everything");
  assert.equal((await fetch(url("scores/d1"))).status,YES);
});
