// The rules of the game: how clues are worked out and which day it is.
// Nothing here touches the page, so it can be tested on its own (test/clues.test.mjs).
const PeakWho=(()=>{
const LEVELS=["","Coordinator","Analyst","Associate","Senior / lead","Director","AVP","VP","SVP","Executive"];
// Province, state or country of each school, for the yellow School clue
const REGIONS={
"Ontario": "Western|U of Toronto|York|Laurier|TMU|Queen’s|George Brown|Guelph|Waterloo|Brock|Sheridan|Algonquin|Lakehead|McMaster|Carleton|Seneca|Windsor|Humber|Ottawa",
"Quebec": "McGill|Concordia|HEC Montréal|Bishop’s|Montréal",
"B.C.": "UBC|Simon Fraser|BCIT|Victoria|Fairleigh Dickinson",
"Alberta": "U of Alberta|Calgary|Lethbridge|SAIT|MacEwan",
"Nova Scotia": "Dalhousie|Saint Mary’s",
"Manitoba": "Manitoba",
"New York": "Cornell|Canisius|Columbia|NYU|Touro|Yeshiva",
"Minnesota": "St. Thomas (MN)|Northwestern St. Paul|Bemidji State|Minnesota State|U of Minnesota",
"Missouri": "Missouri|Saint Louis",
"Wisconsin": "Wisconsin–Stout",
"Florida": "Miami|Lynn",
"Colorado": "Colorado Boulder|Colorado College",
"Delaware": "Delaware",
"Georgia": "Georgia|Georgia State",
"Texas": "UT Dallas|North Texas",
"Maryland": "Washington College",
"Montana": "Montana State",
"D.C.": "George Washington",
"Illinois": "Northwestern|Illinois State",
"Massachusetts": "Brandeis|MIT",
"Indiana": "Notre Dame|Indiana",
"N. Carolina": "Appalachian State",
"Oregon": "Oregon State",
"Arizona": "Grand Canyon",
"France": "Le Havre",
"Scotland": "Napier|Edinburgh",
"England": "London (UK)",
"India": "NMIMS|Delhi|Mumbai",
"Mauritius": "UTech Mauritius",
"Israel": "Bar Ilan",
"Trinidad": "West Indies",
"Pakistan": "Punjab",
"Turkey": "Boğaziçi",
"Macau": "Macau"
};
const REGION=Object.fromEntries(Object.entries(REGIONS).flatMap(([r,s])=>s.split("|").map(x=>[x,r])));
const plain=s=>s.normalize("NFD").replace(/[\u0300-\u036f’'“”"]/g,"").toLowerCase();
// Adds what the clues and search box need to a person from roster.json
const person=p=>{const bare=p.name.replace(/“.*?” /,""),last=bare.slice(bare.indexOf(" ")+1);
  return{...p,study:p.study||["Unknown"],initial:plain(last)[0].toUpperCase(),letters:bare.replace(/[^\p{L}]/gu,"").length,key:plain(p.name),keys:[plain(bare),plain(p.name)].map(k=>k.replace(/-/g," "))}};

// ---- Clues
const FIELD=Object.fromEntries(["Finance|Accounting|Economics","Business|Marketing","Real estate|Architecture","Science|Math|Engineering|Computer science","Arts|Politics|Law|Media & design|Psychology|Education"].flatMap((f,i)=>f.split("|").map(x=>[x,i+1])));
const regions=p=>[...new Set(p.school.map(s=>REGION[s]).filter(Boolean))];
const setCmp=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x))?"go":a.some(x=>b.includes(x))?"near":"";
const numCmp=(a,b,d)=>a===b?"go":Math.abs(a-b)<=d?"near":"";
const clues=(g,a)=>[
  {k:"Team",v:g.teams.join(" + "),s:setCmp(g.teams,a.teams)},
  {k:"School",v:g.school.join(" + "),sub:regions(g).join(" + "),s:setCmp(g.school,a.school)||(regions(g).some(x=>regions(a).includes(x))?"near":"")},
  {k:"Level",v:LEVELS[g.level],s:numCmp(g.level,a.level,1),d:Math.sign(a.level-g.level),w:["lower","higher"]},
  {k:"Studied",v:g.study.join(" + "),s:setCmp(g.study,a.study)||(g.study.some(x=>a.study.some(y=>FIELD[x]&&FIELD[x]===FIELD[y]))?"near":"")},
  {k:"Surname",big:g.initial,s:numCmp(g.initial.charCodeAt(0),a.initial.charCodeAt(0),3),d:Math.sign(a.initial.charCodeAt(0)-g.initial.charCodeAt(0)),w:["earlier","later"]},
  {k:"Letters",big:g.letters,s:numCmp(g.letters,a.letters,2),d:Math.sign(a.letters-g.letters),w:["fewer","more"]}];

// ---- Daily pick: same for everyone, no repeats inside a full pass of the roster
const START="2026-12-22",dayNo=d=>Math.round((Date.parse(d+"T00:00Z")-Date.parse(START+"T00:00Z"))/864e5)+1;
const addDay=(d,n)=>new Date(Date.parse(d+"T00:00Z")+n*864e5).toISOString().slice(0,10);
const dayOf=t=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Toronto",year:"numeric",month:"2-digit",day:"2-digit"}).format(t),today=()=>dayOf(new Date());
const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);h=Math.imul(h^h>>>15,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^h>>>16)>>>0};

return{LEVELS,REGION,FIELD,plain,person,regions,clues,START,dayNo,addDay,dayOf,today,hash};
})();
if(typeof module!=="undefined")module.exports=PeakWho;
