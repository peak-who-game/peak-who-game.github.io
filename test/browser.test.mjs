// Plays the game in a real browser, on a desktop and a phone screen, with the pretend leaderboard.
import test,{before,after} from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {chromium} from "playwright";
import {start} from "../tools/dev-server.mjs";
import P from "../js/clues.js";
const {people,days}=JSON.parse(readFileSync(new URL("../roster.json",import.meta.url),"utf8"));
const id=n=>createHash("sha256").update(n).digest("hex").slice(0,8);
const SCREENS={desktop:{width:1280,height:900},phone:{width:390,height:844}};
let site,browser;
before(async()=>{site=await start(0);browser=await chromium.launch()});
after(async()=>{await browser?.close();site?.server.closeAllConnections();site?.server.close()});

async function open(t,screen="desktop"){
  site.rows.clear();
  const context=await browser.newContext({viewport:SCREENS[screen],reducedMotion:"reduce"}),page=await context.newPage(),errors=[],outside=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route(u=>u.origin!==site.url,r=>{const h=new URL(r.request().url()).hostname;if(!/^fonts\./.test(h))outside.push(h);return r.abort()});
  t.after(()=>context.close());
  await page.goto(site.url);await page.waitForSelector("#start:not([hidden])");
  return{page,ok(){assert.deepEqual(errors,[],"the page had an error");assert.deepEqual(outside,[],"a test tried to reach the internet")}};
}
const play=async(page,name="Tester")=>{await page.fill("#nick",name);await page.click("#bPlay");await page.waitForSelector("#q:enabled:visible")};
const guess=async(page,name)=>{await page.fill("#q",name);await page.press("#q","Enter")};
const answer=()=>people.find(p=>id(p.name)===days[P.dayNo(P.today())-1]).name;
const wrong=n=>people.map(p=>p.name).filter(x=>x!==answer()).slice(0,n);
const rows=()=>[...site.rows].filter(([k])=>k.startsWith("scores/")).map(([,v])=>v);
const until=async(f,what)=>{for(let i=0;i<60;i++){if(await f())return;await new Promise(r=>setTimeout(r,50))}assert.fail("never happened: "+what)};

for(const screen in SCREENS)test(`${screen}: win, reach the leaderboard, change name`,async t=>{
  const {page,ok}=await open(t,screen);
  await play(page);await until(()=>rows()[0]?.guesses===0,"joined as playing");
  await guess(page,wrong(1)[0]);assert.equal(await page.locator("#board .row .t").count(),6);
  await guess(page,answer());await page.waitForSelector("#end:not([hidden])");
  assert.match(await page.textContent("#endLead"),/2 guesses/);
  await until(()=>rows()[0]?.guesses===2,"result saved");assert.equal(rows().length,1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"the page scrolls sideways");
  await page.click("#bBoard");await page.waitForSelector("#rows li.me");
  await page.click("#bRename2");await page.fill("#newName","New name");await page.click("#saveName");
  await until(()=>rows()[0]?.name==="New name","name changed on the board");
  assert.equal(rows()[0].guesses,2);ok();
});
test("eight wrong guesses end the game and count as not solved",async t=>{
  const {page,ok}=await open(t);await play(page);
  for(const n of wrong(8))await guess(page,n);
  await page.waitForSelector("#end:not([hidden])");
  assert.match(await page.textContent("#stamp"),/finished/);
  await until(()=>rows()[0]?.guesses===9,"saved as not solved");ok();
});
test("a refresh keeps your guesses",async t=>{
  const {page,ok}=await open(t);await play(page);
  for(const n of wrong(3))await guess(page,n);
  await page.reload();await page.waitForSelector("#q:enabled:visible");
  assert.equal(await page.locator("#board .row").count(),3);ok();
});
test("practice never touches the leaderboard, and stops after 3 rounds",async t=>{
  const {page,ok}=await open(t),names=people.map(p=>p.name);
  for(let round=0;round<3;round++){
    await page.click("#bPractice");await page.waitForSelector("#q:enabled:visible");
    for(const n of names.slice(0,8)){if(await page.locator("#end").isVisible())break;await guess(page,n)}
    await page.waitForSelector("#end:not([hidden])");
  }
  assert.match(await page.textContent("#bPractice"),/0 left/);
  assert.equal(await page.locator("#bAgain").isDisabled(),true);
  assert.equal(rows().length,0);ok();
});
test("a past day joins that day's leaderboard",{skip:P.dayNo(P.today())<2&&"no past days yet"},async t=>{
  const {page,ok}=await open(t);
  await page.click("#bPast");await page.click("#days li:nth-child(2) [data-play]");await play(page,"Late");
  await until(()=>rows().some(r=>r.n===P.dayNo(P.today())-1&&r.name==="Late"),"joined yesterday's board");ok();
});
