// The page: drawing, playing, saving and the leaderboard. The clue rules are in clues.js.
{
const {LEVELS,plain,person,clues,START,dayNo,addDay,dayOf,today,hash}=PeakWho;
// ---- Settings
// Leaderboard address: a Firebase Realtime Database URL. Leave empty to hide the leaderboard.
// Only the live site uses the real one. Every other copy uses the pretend one in tools/dev-server.mjs,
// so testing never adds scores to the real leaderboard. If the game moves, update LIVE.
const LIVE="peak-who-game.github.io";
const BOARD=location.hostname===LIVE?"https://peak-who-default-rtdb.firebaseio.com":location.origin+"/pretend-board";

// ---- Roster, loaded from roster.json, which the weekly check keeps up to date
let PEOPLE=[],BY={},IDS={},DAYS=[],FACES_URL="faces.jpg";
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("");
async function loadRoster(){
  const r=await fetch("roster.json",{cache:"no-cache"});if(!r.ok)throw Error(r.status);
  const d=await r.json();DAYS=d.days;FACES_URL=d.faces;
  PEOPLE=d.people.map(person);
  BY=Object.fromEntries(PEOPLE.map(p=>[p.name,p]));
  for(const p of PEOPLE)IDS[(await sha(p.name)).slice(0,8)]=p;
}

// Someone who has left can still be on an old date, so a stand-in is chosen for that day.
const pick=d=>IDS[DAYS[dayNo(d)-1]]||[...PEOPLE].sort((a,b)=>hash(d+a.name)-hash(d+b.name))[0];

// ---- State. Daily results are kept in this browser.
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const read=(k,old)=>{try{return JSON.parse(localStorage.getItem(k))||old}catch{return old}};
let store=read("peakwho.v1",{});
const keep=()=>{try{localStorage.setItem("peakwho.v1",JSON.stringify(store))}catch{}};
let g; // {mode:"daily"|"past"|"practice", day, answer, guesses, hint}
const A=()=>BY[g.answer],won=()=>g.guesses.includes(g.answer),over=()=>won()||g.guesses.length>=8;

const CAMPS=[[428,312],[500,284],[572,270],[610,244],[572,200],[630,182],[644,150],[640,116]],BASE=[372,318],TOP=[646,62];
$("camps").innerHTML=CAMPS.map(([x,y])=>`<circle class="camp" cx="${x}" cy="${y}" r="7"/>`).join("");
$("lv").textContent="Seniority from the title, on nine steps: "+LEVELS.slice(1).join(", ")+". Yellow is one step away. The arrow points towards the answer.";

// A finished daily puzzle, or null
const result=d=>{const s=store[d];if(!s?.g)return null;const w=s.g.includes(s.a);return w||s.g.length>=8?{n:s.g.length,w,s}:null};

function draw(fresh){
  const n=g.guesses.length,a=A(),end=over();
  $("which").textContent=g.mode==="past"?`Past puzzle No. ${dayNo(g.day)}, ${longDay(g.day)}, ${end?(won()?`solved in ${n} of 8`:"not solved this time"):"guess the teammate in 8 tries"}`:`No. ${dayNo(g.day)}, guess the Peakhill teammate in 8 tries`;
  $("board").innerHTML=g.guesses.map((name,i)=>{const p=BY[name];return`<div class="row${fresh&&i===n-1?" new":""}" role="group" aria-label="Guess ${i+1}: ${esc(name)}"><div class="who">${esc(name)}</div>${clues(p,a).map((c,j)=>{
    const st=c.s==="go"?"match":c.s?"close":"no match",ar=c.d?`<i>${c.d>0?"▲":"▼"} ${c.w[+(c.d>0)]}</i>`:"";
    return`<div class="t ${c.s}" style="--i:${j}" role="img" aria-label="${c.k}: ${esc(c.big??c.v)}${c.sub?", "+esc(c.sub):""}, ${st}${c.d?", answer is "+c.w[+(c.d>0)]:""}"><em>${c.k}</em>${c.big!=null?`<b>${c.big}</b>`:esc(c.v)}${c.sub?`<i>${esc(c.sub)}</i>`:""}${ar}</div>`}).join("")}</div>`}).join("")
    +(end?"":Array.from({length:8-n},(_,i)=>`<div class="blank">${n+i+1}</div>`).join(""));
  const [x,y]=won()?TOP:n?CAMPS[n-1]:BASE;
  $("climber").style.transform=`translate(${x}px,${y}px)`;
  $("dusk").style.opacity=won()?0:n*.075;$("sun").style.transform=`translateY(${won()?0:n*18}px)`;
  document.querySelectorAll(".camp").forEach((c,i)=>c.classList.toggle("used",i<n));
  $("flag").textContent=end?a.name[0]+a.initial:"?";
  $("q").disabled=end;
  const gate=needName(),fresh0=gate&&!end&&!n;$("start").hidden=!gate;if(gate&&end)$("end").after($("start"));else document.querySelector(".ask").before($("start"));
  document.querySelector(".ask").hidden=document.querySelector(".line").hidden=end||gate;
  for(const x of[document.querySelector(".heads"),$("board"),document.querySelector(".key")])x.hidden=fresh0;
  if(gate){const late=g.day!==today(),known=!!me.name;$("as").hidden=$("bRename").hidden=!known;$("nick").hidden=$("nickLab").hidden=known;$("asName").textContent=me.name||"";$("startHead").textContent=end?"Add your result":`Puzzle No. ${dayNo(g.day)}`;$("startText").textContent=end?`Add your name to join ${late?"that day's":"today's"} leaderboard.`:n?"Add your name to carry on. Your guesses are saved.":"Name the mystery teammate in 8 guesses. The clock starts when you press Play."+(late?" You'll join that day's leaderboard, marked as played later.":"");
    $("bPlay").textContent=end?"Add me":n?"Continue":"Play";$("nick").value=me.name||$("nick").value}$("bSil").disabled=end||g.sil;$("bHint").disabled=end||g.hint;$("bHint").classList.toggle("locked",!end&&!g.hint&&n<7);$("say").classList.remove("err");
  const pts=a.outline,has=a.face!=null,show=end?has:g.sil;$("sil").hidden=!show;
  if(end)$("end").prepend($("sil"));else $("end").before($("sil"));
  $("end").classList.toggle("pic",!!(end&&has));$("end").classList.toggle("new",!!fresh);
  const face=$("sil").querySelector("image"),k=a.face;
  if(end&&has){face.setAttribute("x",-200*(k%14));face.setAttribute("y",-200*Math.floor(k/14));face.setAttribute("href",FACES_URL)}else face.removeAttribute("href");
  $("sil").querySelector("svg").setAttribute("aria-label",end?"Photo of "+a.name:"Silhouette of the mystery teammate");
  if(n&&!end)new Image().src=FACES_URL;
  if(show){$("sil").firstElementChild.style.display=pts||end?"":"none";$("sil").querySelector("path").setAttribute("d",!pts?"":"M"+pts.match(/..../g).map(h=>parseInt(h.slice(0,2),16)+" "+parseInt(h.slice(2),16)).join("L")+"Z");
    $("sil").lastElementChild.hidden=end;$("sil").lastElementChild.textContent=!pts?(a.school[0]!=="Unknown"?`No silhouette for this one. They went to ${a.school.join(" and ")}.`:`No silhouette or school listed for this one. Their team is ${a.teams.join(" and ")}.`):"Who is this?"}
  $("q").placeholder=end?"Puzzle finished":"Type a teammate's name";
  const twin=!end&&n&&clues(BY[g.guesses[n-1]],a).every(c=>c.s==="go");
  $("say").textContent=end?"":twin?"So close: every clue matches, but it is someone else with the same six clues.":g.hint?`Hint: their first name starts with ${a.name[0]}.`:n===7?"Last guess. First initial is unlocked.":n?`${8-n} guesses left.`:"";
  $("end").hidden=!end;
  if(end){
    const took=g.t0&&g.t1?" in "+clock(g.t1-g.t0):"";
    $("endLead").textContent=won()?(n===1?"First try. You reached the summit"+took+".":`You reached the summit in ${n} guesses.${took?" Time "+took.slice(4)+".":""}`):"Dark before the summit. It was";
    $("endName").textContent=a.name;
    $("endInfo").textContent=`${a.title}. ${a.teams.join(" and ")}.`;
    $("stamp").hidden=g.mode!=="daily";$("stamp").textContent=won()?"✓ Today's puzzle complete":"Today's puzzle finished";$("stamp").classList.toggle("lost",!won());
    $("bToday").hidden=g.mode==="daily";$("bToday").textContent=result(today())?"See today's result":"Today's puzzle";$("bShare").textContent="Copy result";
  }
  const d=result(today());$("bDay").textContent=d?`${d.w?"✓ Solved":"Missed"} today: ${d.w?d.n:"X"}/8`:"Today's puzzle";$("bDay").className=d?(d.w?"done":"lost"):"";
  if(g.mode==="daily"&&end)$("which").textContent=`No. ${dayNo(g.day)}, ${won()?"solved in "+n+" of 8":"not solved this time"}`;
  allowance();tick();showClock();boardBox();
}
function tick(){
  if(!g||g.mode!=="daily"||!over()){$("next").textContent="";return}
  if(today()!==g.day){$("next").textContent="A new puzzle is ready.";$("bToday").hidden=false;return}
  const [h,m]=new Intl.DateTimeFormat("en-GB",{timeZone:"America/Toronto",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(new Date()).split(":").map(Number),r=1440-h*60-m;
  $("next").textContent=`Next teammate in ${Math.floor(r/60)}h ${r%60}m.`;
}
const clock=ms=>{const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s%60).padStart(2,"0")};
// The clock starts when Play is pressed and keeps running if the page is closed.
function startClock(){if(g.mode!=="practice"&&!g.t0&&!g.guesses.length)g.t0=Date.now()}
function showClock(){
  $("clock").hidden=!g||g.mode==="practice"||over()||needName()||(!g.t0&&g.guesses.length>0);
  $("clock").lastElementChild.textContent=g?.t0?clock((g.t1||Date.now())-g.t0):"0:00";
}
setInterval(showClock,500);
// Every tab shares one daily puzzle: before a move, and whenever another tab saves, catch up with what is stored.
// Returns true if this tab was behind and has just been redrawn.
function catchUp(){
  store=read("peakwho.v1",store);if(!g||g.mode!=="daily")return false;
  const s=store[g.day];if(!s?.g)return false;
  const behind=s.g.length>g.guesses.length||(s.s&&!g.sil)||(s.h&&!g.hint)||(s.t0&&!g.t0)||(s.name&&!g.name);
  if(!behind)return false;
  if(g.day===today())daily();return true;
}
addEventListener("storage",e=>{if(e.key==="peakwho.v1"||e.key===null){if(!catchUp()&&g)draw()}else if(e.key==="peakwho.practice"&&g)allowance()});
function daily(){const d=today(),s=store[d];g={mode:"daily",day:d,answer:s?.a in BY?s.a:pick(d).name,guesses:(s?.g||[]).filter(x=>x in BY),hint:!!s?.h,sil:!!s?.s,t0:s?.t0,t1:s?.t1,name:s?.name};close();draw()}
// Past puzzles played later are remembered separately, so they never touch stats. A result from the day itself comes first.
const pastRec=d=>result(d)?store[d]:read("peakwho.past",{})[d]||store[d];
const rec=d=>d===today()?store[d]:pastRec(d);
function setRec(d,patch){
  store=read("peakwho.v1",store);const m=read("peakwho.past",{});
  if(d!==today()&&!result(d)&&m[d]){m[d]={...m[d],...patch};try{localStorage.setItem("peakwho.past",JSON.stringify(m))}catch{}}
  else{store[d]={...store[d],...patch};keep()}
}
const done=s=>{if(!s?.g?.length)return null;const w=s.g.includes(s.a);return w||s.g.length>=8?{n:s.g.length,w}:null};
function past(d){
  const s=pastRec(d),ok=s?.a in BY;
  g={mode:"past",day:d,answer:ok?s.a:pick(d).name,guesses:ok?s.g.filter(x=>x in BY):[],hint:ok&&!!s.h,sil:ok&&!!s.s,t0:ok?s.t0:undefined,t1:ok?s.t1:undefined,name:ok?s.name:undefined};close();draw();
}
function savePast(){const m=read("peakwho.past",{});m[g.day]={...(m[g.day]||store[g.day]),a:g.answer,g:g.guesses,h:g.hint,s:g.sil,t0:g.t0,t1:g.t1,name:g.name};try{localStorage.setItem("peakwho.past",JSON.stringify(m))}catch{}}
// Practice: a browser that has opened the private admin link is unlimited, everyone else gets 3 rounds a day.
// Only a SHA-256 of the admin key is stored here. To change the key, replace ADMIN with the hash of a new one.
// A round counts from its first guess or hint, and an unfinished one is picked up again.
const MAX=3;let admin=false,pr={};
const quota=()=>{pr=read("peakwho.practice",pr);if(pr.d!==today())pr={d:today(),used:0,round:null};return pr};
const left=()=>admin?Infinity:Math.max(0,MAX-quota().used);
const ADMIN="381b6434c1b9424bd4d80a0ad7a39af88c89f0fe64598bc7bf11b4bd4c689352";
const role=(async()=>{try{
  const k=location.hash.slice(1)||localStorage.getItem("peakwho.admin")||"";
  const d=k&&[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(k)))].map(b=>b.toString(16).padStart(2,"0")).join("");
  if(d===ADMIN){admin=true;localStorage.setItem("peakwho.admin",k);if(location.hash)history.replaceState(null,"",location.pathname)}
}catch{}if(g)allowance()})();
function allowance(){
  const l=left(),q=quota(),open=q.round&&!admin;
  $("bPractice").textContent=admin?"Practice":`Practice (${l} left)`;
  $("bAgain").disabled=!l&&!open;$("bAgain").textContent=!l&&!open?"No practice left today":g.mode==="practice"?"Another round":"Practice round";
  if(g.mode==="practice")$("which").textContent=admin?"Practice round, doesn't count":`Practice round ${Math.min(MAX,g.counted?g.counted:q.used+1)} of ${MAX} today, doesn't count`;
}
async function practice(){
  await Promise.race([role,new Promise(r=>setTimeout(r,2500))]);
  const q=quota();
  if(!admin&&q.round&&q.round.answer in BY){g=q.round;close();draw();return}
  allowance();if(!left()){$("say").textContent="You've used your 3 practice games for today. More tomorrow.";$("say").classList.add("err");$("say").scrollIntoView({block:"nearest"});return}
  let p;do p=PEOPLE[Math.floor(Math.random()*PEOPLE.length)];while(p.name===pick(today()).name||p.name===g?.answer);
  g={mode:"practice",day:"",answer:p.name,guesses:[],hint:false,sil:false};close();draw();$("q").focus();
}
function savePractice(){
  const q=quota();if(!g.counted){q.used++;g.counted=q.used}
  q.round=over()?null:g;try{localStorage.setItem("peakwho.practice",JSON.stringify(q))}catch{}
}
function save(){if(g.mode==="past")savePast();if(g.mode==="practice")savePractice();if(g.mode==="daily"){store[g.day]={...store[g.day],a:g.answer,g:g.guesses,h:g.hint,s:g.sil,t0:g.t0,t1:g.t1,p:over()?g.guesses.map(n=>clues(BY[n],A()).map(c=>c.s)):undefined};keep()}}
function guess(name){
  const n=g.guesses.length;if(catchUp()&&g.guesses.length!==n){$("q").value="";close();if(!over())$("say").textContent="Caught up with your other tab. Guess again.";return}
  if(over()||g.guesses.includes(name))return;startClock();g.guesses.push(name);if(over()&&g.t0)g.t1=Date.now();save();$("q").value="";close();draw(true);if(over())$("end").scrollIntoView({block:"nearest"});if(g.mode!=="practice")sync(g.day)}

// ---- Search box
let hits=[],at=0;
function close(){hits=[];$("opts").hidden=true;$("q").setAttribute("aria-expanded","false");$("q").removeAttribute("aria-activedescendant")}
function list(){
  // First names match from the first letter; surnames (and nicknames) need two letters or more.
  const w=plain($("q").value).replace(/-/g," ").trim().replace(/\s+/g," ");if(!w)return close();
  const rank=p=>p.keys.some(k=>k.startsWith(w))?0:w.length>1&&p.keys.some(k=>k.includes(" "+w))?1:2;
  hits=PEOPLE.filter(p=>!g.guesses.includes(p.name)&&rank(p)<2).sort((a,b)=>rank(a)-rank(b)||a.key.localeCompare(b.key));at=0;show();
}
function show(){
  $("opts").hidden=false;$("q").setAttribute("aria-expanded","true");
  $("opts").innerHTML=hits.length?hits.map((p,i)=>`<li id="o${i}" role="option" aria-selected="${i===at}" data-i="${i}">${esc(p.name)}</li>`).join(""):`<li>No teammate by that name, or already guessed</li>`;
  if(hits.length){$("q").setAttribute("aria-activedescendant","o"+at);$("o"+at).scrollIntoView({block:"nearest"})}
}
$("q").addEventListener("input",list);
$("q").addEventListener("keydown",e=>{
  if(e.key==="Escape")close();
  if(!hits.length)return;
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();at=(at+(e.key==="ArrowDown"?1:-1)+hits.length)%hits.length;show()}
  if(e.key==="Enter"){e.preventDefault();guess(hits[at].name)}
});
$("opts").addEventListener("mousedown",e=>e.preventDefault());
$("opts").addEventListener("click",e=>{const li=e.target.closest("[data-i]");if(li)guess(hits[li.dataset.i].name)});
$("q").addEventListener("blur",()=>setTimeout(()=>{if(document.activeElement!==$("q"))close()},150));

// ---- Buttons
$("bSil").onclick=()=>{catchUp();if(over())return;startClock();g.sil=true;save();draw()};
$("bHint").onclick=()=>{
  catchUp();if(over())return;
  if(g.guesses.length<7){$("say").textContent="You can only use First initial on your last guess.";$("say").classList.add("err");return}
  g.hint=true;save();draw()};
$("bPractice").onclick=$("bAgain").onclick=practice;$("bToday").onclick=daily;$("bDay").onclick=()=>{daily();if(over())$("end").scrollIntoView({block:"center"});else focusIn()};
$("bShare").onclick=async()=>{
  const sq={go:"🟩",near:"🟨","":"⬜"},t=`Peak Who ${g.mode==="practice"?"practice":"No. "+dayNo(g.day)}: ${won()?g.guesses.length:"X"}/8${won()&&g.t0&&g.t1?" in "+clock(g.t1-g.t0):""}${g.sil||g.hint?" with "+[g.sil&&"silhouette",g.hint&&"initial"].filter(Boolean).join(" and "):""}\n`+g.guesses.map(n=>clues(BY[n],A()).map(c=>sq[c.s]).join("")).join("\n");
  try{await navigator.clipboard.writeText(t);$("bShare").textContent="Copied"}catch{$("bShare").textContent="Copy blocked here"}
};
$("bHelp").onclick=()=>$("dHelp").showModal();
// Past puzzles: every earlier day, newest first, two weeks at a time
let shown=14;
const longDay=d=>new Date(d+"T12:00Z").toLocaleDateString("en-CA",{weekday:"long",month:"long",day:"numeric",timeZone:"UTC",...(d.slice(0,4)!==today().slice(0,4)&&{year:"numeric"})});
function pastList(){
  store=read("peakwho.v1",store);const total=dayNo(today());
  $("pastSay").textContent="Missed a day? Play it now and you'll join that day's leaderboard, marked as played later. Only today's puzzle counts for your stats.";
  $("days").innerHTML=Array.from({length:Math.min(total,shown)},(_,i)=>{
    const d=addDay(today(),-i),s=i?pastRec(d):store[d],x=done(s),full=longDay(d),on=!x&&(s?.g?.length||(!i&&s?.name)),gone=x&&!(s.a in BY);
    const act=x?"See results":on?"Continue":"Play";
    return`<li><div><strong>${i>1?full:(i?"Yesterday, ":"Today, ")+full}</strong><span>No. ${dayNo(d)} · </span><span class="${x?.w?"ok":""}">${x?x.w?`✓ You solved it in ${x.n}`:"You didn't solve it":on?"You're partway through":"You haven't played it"}</span></div><div class="acts"><button class="main" ${gone?"data-stats":"data-play"}="${d}" aria-label="${act}, ${full}">${act}</button><button data-board="${d}" aria-label="Leaderboard for ${full}">Leaderboard</button></div></li>`}).join("");
  $("older").hidden=total<=shown;
}
$("bPast").onclick=()=>{shown=14;pastList();$("dPast").showModal()};
$("older").onclick=()=>{const n=shown;shown+=14;pastList();$("days").children[n]?.querySelector("button").focus()};
$("days").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;$("dPast").close();
  if(b.dataset.stats)$("bStats").click();else if(b.dataset.play===today())$("bDay").click();else if(b.dataset.play){past(b.dataset.play);if(over())$("end").scrollIntoView({block:"center"});else{scrollTo({top:0});focusIn()}}else openBoard(b.dataset.board);
};
$("bStats").onclick=()=>{
  const done=Object.entries(store).map(([d,s])=>({d,n:s.g.length,w:s.g.includes(s.a)})).filter(r=>r.w||r.n>=8),wins=new Set(done.filter(r=>r.w).map(r=>r.d));
  let cs=0,d=today();if(!wins.has(d)&&!done.some(r=>r.d===d))d=addDay(d,-1);while(wins.has(d)){cs++;d=addDay(d,-1)}
  let best=0;for(const s of wins)if(!wins.has(addDay(s,-1))){let k=0,x=s;while(wins.has(x)){k++;x=addDay(x,1)}best=Math.max(best,k)}
  $("nums").innerHTML=[[done.length,"Played"],[done.length?Math.round(wins.size/done.length*100)+"%":"–","Won"],[cs,"Streak"],[best,"Best streak"]].map(([a,b])=>`<div><b>${a}</b><span>${b}</span></div>`).join("");
  const c=Array.from({length:8},(_,i)=>done.filter(r=>r.w&&r.n===i+1).length),m=Math.max(1,...c);
  $("dist").innerHTML=c.map((v,i)=>`<div class="bar"><span>${i+1}</span><div style="--w:${v/m*100}%">${v}</div></div>`).join("");
  $("hist").innerHTML=done.sort((a,b)=>b.d.localeCompare(a.d)).map(r=>{const s=store[r.d];return`<div class="past"><div><b>${esc(s.a)}</b><br><span>${r.d===today()?"Today":r.d}${r.d>=START?", No. "+dayNo(r.d):""}</span></div><b>${r.w?r.n:"X"}/8${s.t0&&s.t1?" · "+clock(s.t1-s.t0):""}</b><div class="sq" aria-hidden="true">${(s.p||(s.a in BY?s.g.filter(n=>n in BY).map(n=>clues(BY[n],BY[s.a]).map(c=>c.s)):[])).map(q=>`<div>${q.map(c=>`<i class="${esc(c)}"></i>`).join("")}</div>`).join("")}</div></div>`}).join("")||"<p>Finish a daily puzzle and it will be listed here.</p>";
  $("dStats").showModal();
};
// Clicking outside a window closes it. The press must start outside too, so selecting text never closes it by accident.
document.querySelectorAll("dialog").forEach(w=>{
  const out=e=>{const q=w.getBoundingClientRect();return e.target===w&&(e.clientX<q.left||e.clientX>q.right||e.clientY<q.top||e.clientY>q.bottom)};let from=false;
  w.addEventListener("pointerdown",e=>from=out(e));w.addEventListener("click",e=>{if(from&&out(e))w.close();from=false});
});
document.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)catchUp();tick()});
addEventListener("pageshow",e=>{if(e.persisted)catchUp()});
setInterval(tick,30000);

// ---- Leaderboard. One entry per person per day; the database refuses edits and entries for other days.
let me=read("peakwho.me",{});
if(!me.id)me.id=[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,"0")).join("");
const keepMe=()=>{try{localStorage.setItem("peakwho.me",JSON.stringify(me))}catch{}};keepMe();
const slot=d=>`${BOARD.replace(/\/$/,"")}/scores/d${dayNo(d)}`,myKey=async d=>(await sha(me.id+"|"+d)).slice(0,24);
// Pressing Play puts you on the day's board as "playing" (0 guesses). Finishing fills in the result: 1 to 8, or 9 for not solved.
let posting=false,trouble=false;
const needName=()=>!!(BOARD&&g&&(g.mode==="past"||g.mode==="daily"&&g.day===today())&&!g.name&&!rec(g.day)?.posted&&(!over()||g.t1));
const focusIn=()=>(!needName()?$("q"):$("nick").hidden?$("bPlay"):$("nick")).focus();
const cleanName=s=>s.replace(/[<>\s]+/g," ").trim().slice(0,20);
const NOW={".sv":"timestamp"};
// Every write carries a private key that only this browser can work out, so nobody else can change your entries.
async function write(d,row){
  const k=await myKey(d),at=`d${dayNo(d)}/${k}`,s=(await sha("own|"+me.id+"|"+d)).slice(0,32);
  return fetch(BOARD.replace(/\/$/,"")+"/.json",{method:"PATCH",body:JSON.stringify({["scores/"+at]:{...row,n:dayNo(d)},["proof/"+at]:{s,t:NOW}})});
}
const readRow=async d=>(await fetch(`${slot(d)}/${await myKey(d)}.json`,{cache:"no-store"})).json();
async function sync(d){
  const s=rec(d);if(!BOARD||posting||!s?.name||s.posted||d>today()||d<START)return;
  const res=done(s),fin=!!(res&&s.t1);if(!fin&&(s.joined||res))return;
  posting=true;let state="",own=false;
  try{
    const r=await write(d,{name:s.name,guesses:fin?(res.w?res.n:9):0,ms:fin?Math.round(Math.max(0,Math.min(864e5,s.t1-s.t0))):0,at:NOW});
    if(r.ok){state=fin?"posted":"joined";own=true}
    else{const row=await readRow(d);state=row?.guesses>0?"posted":row&&!fin?"joined":""}
  }catch{}
  posting=false;if(g?.day===d)trouble=!state&&fin;
  if(state)setRec(d,{[state]:true,...(own&&{own})});
  if(g)boardBox();if(state==="joined"&&done(rec(d)))sync(d);
}
// Anything finished but not yet on its board is tried again, whichever day it belongs to
const allDays=()=>[...new Set([...Object.keys(store),...Object.keys(read("peakwho.past",{}))])].sort().reverse();
const catchUpBoard=()=>{if(!g||posting)return;const d=allDays().find(d=>{const s=rec(d);return s?.name&&!s.posted&&(done(s)?s.t1:!s.joined&&d===today())});if(d)sync(d)};
setInterval(catchUpBoard,15000);addEventListener("online",catchUpBoard);
function boardBox(){
  const on=g.mode!=="practice"&&over();$("bPost").hidden=!(BOARD&&on);
  $("postErr").hidden=!(trouble&&on);$("postErr").textContent="Your result hasn't reached the leaderboard yet. Keep this page open and it will try again.";
}
$("bPost").onclick=()=>openBoard(g.day);
$("start").onsubmit=e=>{
  e.preventDefault();const name=me.name||cleanName($("nick").value);
  if(!name){$("startSay").textContent="Type a display name to play.";$("nick").focus();return}
  $("startSay").textContent="";if(g.mode==="daily"&&g.day!==today()){daily();return}
  if(g.mode==="daily"&&catchUp()&&g.name)return;
  if(g.mode==="past"){const s=rec(g.day);if(s?.name&&s.g?.length>g.guesses.length){past(g.day);return}}
  me={...me,...read("peakwho.me",{}),name};keepMe();g.name=name;startClock();save();setRec(g.day,{name});draw();if(!over())$("q").focus();trouble=false;sync(g.day);
};
// ---- Change display name, here and on the boards this browser has already joined (the latest 60 days)
function openRename(){$("newName").value=me.name||"";$("nameSay").textContent="";$("dName").showModal();$("newName").select()}
$("bRename").onclick=$("bRename2").onclick=openRename;
$("nameForm").onsubmit=async e=>{
  e.preventDefault();const name=cleanName($("newName").value);if(!name){$("nameSay").textContent="Type a name first.";return}
  $("saveName").disabled=true;$("nameSay").textContent="Saving…";me={...me,...read("peakwho.me",{}),name};keepMe();
  let bad=0,old=0;
  for(const d of allDays().slice(0,60)){
    const s=rec(d);if(!s?.name||s.name===name)continue;
    if(!s.joined&&!s.posted){setRec(d,{name});continue}
    if(!s.own){old++;continue}
    try{const row=await readRow(d);if(row){const r=await write(d,{name,guesses:row.guesses,ms:row.ms,at:row.at});if(!r.ok)throw 0}setRec(d,{name})}catch{bad++}
  }
  if(g?.name)g.name=rec(g.day)?.name||g.name;
  $("saveName").disabled=false;if(needName())draw();
  if($("dBoard").open)openBoard(boardDate);
  $("nameSay").textContent=bad?"Your new name is saved, but some leaderboard entries couldn't be updated. Try again in a moment.":old?`Saved. ${old===1?"1 older entry keeps":old+" older entries keep"} the previous name.`:"Saved.";
  if(!bad&&!old)setTimeout(()=>$("dName").close(),700);
};
let boardDate="";
const nice=d=>d===today()?"Today":d===addDay(today(),-1)?"Yesterday":new Date(d+"T12:00Z").toLocaleDateString("en-CA",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
async function openBoard(d){
  boardDate=d;const t=d===today();
  $("boardDay").textContent=nice(d);$("bPrev").disabled=d<=START;$("bNext").disabled=t;$("bNow").hidden=t;
  $("winner").hidden=true;$("rows").innerHTML="";$("boardSay").textContent=BOARD?"Loading…":"Opening soon. Your times are being kept, so you can add today's result once it opens.";
  if(!$("dBoard").open)$("dBoard").showModal();if(!BOARD)return;
  try{
    const r=await fetch(slot(d)+".json",{cache:"no-store"});if(!r.ok)throw 0;
    const mine=await myKey(d),all=Object.entries(await r.json()||{}).map(([k,v])=>({k,...v,late:dayOf(+v.at)>d})).sort((a,b)=>a.late-b.late||(+a.guesses||99)-(+b.guesses||99)||a.ms-b.ms||a.at-b.at);
    if(boardDate!==d)return;
    const gs=v=>+v.guesses===9?"Not solved":+v.guesses?`${+v.guesses} ${+v.guesses===1?"guess":"guesses"}`:t||v.late&&Date.now()-v.at<36e5?"Playing":"Didn't finish",won1=all.length&&!all[0].late&&+all[0].guesses>0&&+all[0].guesses<9;
    $("boardSay").textContent=all.length?`${all.length} ${all.length===1?"player":"players"}, puzzle No. ${dayNo(d)}`:t?"Nobody yet. Play today's puzzle to be first.":"Nobody played that day.";
    if(won1){$("winner").hidden=false;$("winner").innerHTML=`${t?"In the lead":"Winner"}<strong>${esc(all[0].name)}</strong>${gs(all[0])}, ${clock(+all[0].ms)}`}
    $("rows").innerHTML=all.map((v,i)=>`${v.late&&!all[i-1]?.late?'<li class="split">Played later</li>':""}<li${v.k===mine?' class="me"':""}><b>${i+1}</b><span>${esc(v.name)}${v.k===mine?" (you)":""}</span><span>${gs(v)}</span><span>${+v.guesses?clock(+v.ms):"–"}</span></li>`).join("");
  }catch{if(boardDate===d)$("boardSay").textContent="Couldn't load the leaderboard. Try again in a moment."}
}
$("bRename2").hidden=!BOARD;
$("bBoard").onclick=$("bNow").onclick=()=>openBoard(today());
$("bPrev").onclick=()=>openBoard(addDay(boardDate,-1));$("bNext").onclick=()=>openBoard(addDay(boardDate,1));

// ---- Updates: when someone comes back to an open tab, load the new day or a new version of the game
let version,looked=0;
const seen=async()=>{const r=await Promise.all(["./","roster.json"].map(u=>fetch(u,{method:"HEAD",cache:"no-cache"})));return r.every(x=>x.ok)?r.map(x=>x.headers.get("etag")||x.headers.get("last-modified")).join():null};
document.addEventListener("visibilitychange",async()=>{
  if(document.hidden||!g||(g.mode==="past"&&g.guesses.length&&!over())||document.querySelector("dialog[open]")||$("q").value||(needName()&&document.activeElement===$("nick")))return;
  if(g.mode==="daily"&&g.day!==today()&&(over()||!g.guesses.length)){location.reload();return}
  if(Date.now()-looked<3e5)return;looked=Date.now();
  try{const v=await seen();if(v&&version&&v!==version)location.reload();else version=v||version}catch{}
});

// ---- Boot
(async()=>{
  $("which").textContent="Loading the team…";$("q").disabled=true;for(const i of["bDay","bPast","bPractice","bStats","bSil","bHint"])$(i).disabled=true;
  try{await loadRoster()}catch{$("which").textContent="The team list didn't load. Refresh the page to try again.";return}
  for(const i of["bDay","bPast","bPractice","bStats"])$(i).disabled=false;
  navigator.storage?.persist?.().catch(()=>{});
  daily();catchUpBoard();seen().then(v=>version=v,()=>{});
})();
}
