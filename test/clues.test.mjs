// The clue rules, the calendar, and whether the project's files agree with each other.
import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import P from "../js/clues.js";
const file=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const someone=(x={})=>P.person({name:"Alex Moss",teams:["Funding"],school:["Western"],level:4,study:["Finance"],...x});
const clue=(k,guess,answer)=>P.clues(someone(guess),someone(answer)).find(c=>c.k===k);

test("guessing the right person turns every clue green",()=>assert.ok(P.clues(someone(),someone()).every(c=>c.s==="go")));
test("team: sharing one of two teams is yellow",()=>{
  assert.equal(clue("Team",{teams:["Funding","Marketing"]},{}).s,"near");
  assert.equal(clue("Team",{teams:["Marketing"]},{}).s,"");
});
test("school: same province is yellow, elsewhere is not",()=>{
  assert.equal(clue("School",{school:["York"]},{}).s,"near");
  assert.equal(clue("School",{school:["McGill"]},{}).s,"");
  assert.equal(clue("School",{school:["Unknown"]},{school:["Unknown"]}).s,"go");
});
test("level: one step is yellow and the arrow points to the answer",()=>{
  const up=clue("Level",{level:3},{level:4}),down=clue("Level",{level:9},{level:4});
  assert.deepEqual([up.s,up.d,down.s,down.d],["near",1,"",-1]);
});
test("studied: a related subject is yellow",()=>{
  assert.equal(clue("Studied",{study:["Economics"]},{}).s,"near");
  assert.equal(clue("Studied",{study:["Law"]},{}).s,"");
});
test("surname: within 3 letters is yellow",()=>{
  assert.equal(clue("Surname",{name:"Alex Poss"},{}).s,"near");
  assert.equal(clue("Surname",{name:"Alex Qoss"},{}).s,"");
});
test("letters: within 2 is yellow, nicknames and accents are handled",()=>{
  assert.equal(clue("Letters",{name:"Alex Mosses"},{}).s,"near");
  assert.equal(clue("Letters",{name:"Alex Mossesx"},{}).s,"");
  const p=someone({name:"Zoé “Zed” Élan-Roy"});
  assert.deepEqual([p.initial,p.letters],["E",10]);
});

test("days change at midnight in Toronto, in winter and summer",()=>{
  assert.equal(P.dayOf(new Date("2027-01-15T04:59Z")),"2027-01-14");
  assert.equal(P.dayOf(new Date("2027-01-15T05:00Z")),"2027-01-15");
  assert.equal(P.dayOf(new Date("2027-07-15T03:59Z")),"2027-07-14");
  assert.equal(P.dayOf(new Date("2027-07-15T04:00Z")),"2027-07-15");
  assert.equal(P.dayNo("2026-12-22"),1);
  assert.equal(P.dayNo(P.addDay("2026-12-22",365)),366);
});
test("the game, the weekly check and the leaderboard rules agree on day 1",()=>{
  const [y,m,d]=P.START.split("-").map(Number);
  assert.match(file("tools/update_roster.py"),new RegExp(`START = dt\\.date\\(${y}, ${m}, ${d}\\)`));
  assert.ok(file("database.rules.json").includes(`now >= ${Date.parse(P.START+"T00:00-05:00")} +`));
});
test("everyone in roster.json can be played",t=>{
  const {people,days,faces}=JSON.parse(file("roster.json"));
  assert.equal(new Set(people.map(p=>p.name)).size,people.length,"a name appears twice");
  for(const p of people){
    assert.ok(P.LEVELS[p.level],`${p.name}: level ${p.level} is not one of the nine`);
    for(const k of["teams","school","study"])assert.ok(p[k]?.length,`${p.name}: ${k} is empty`);
    assert.ok(p.outline==null||/^([0-9a-f]{4})+$/.test(p.outline),`${p.name}: the outline is broken`);
  }
  assert.match(faces,/^faces\.jpg/);
  // Past days may point to someone who has left. Future days must not.
  const ids=new Set(people.map(p=>createHash("sha256").update(p.name).digest("hex").slice(0,8))),now=P.dayNo(P.today());
  assert.ok(days.slice(now).every(d=>ids.has(d)),"a future day points to nobody");
  assert.ok(days.length-now>=30,"fewer than 30 days are scheduled. Run the weekly roster check");
  const lost=[...new Set(people.flatMap(p=>p.school))].filter(s=>s!=="Unknown"&&!P.REGION[s]);
  if(lost.length)t.diagnostic(`No province or country set in js/clues.js for: ${lost.join(", ")}`);
});
test("index.html points to the current css and js",()=>execFileSync(process.execPath,[fileURLToPath(new URL("../tools/stamp.mjs",import.meta.url)),"--check"]));
