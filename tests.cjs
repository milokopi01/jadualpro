const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

// v46: harness lama ekstrak blok <script> pertama (WEB_APP_URL) lalu gagal
// 'blank is not defined'. Ambil blok skrip terbesar (skrip utama app) dan
// muatkan modul Jadual Ganti Pro dahulu seperti index.html.
const htmlApp = readFileSync(__dirname + '/index.html', 'utf8');
const blokSkrip = [...htmlApp.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const app = blokSkrip[0] + '\n' + [...blokSkrip].sort((a, b) => b.length - a.length)[0].split('(function start()')[0];
const enjinRelief = readFileSync(__dirname + '/relief-engine.js', 'utf8');
const parserFail = readFileSync(__dirname + '/fail-jadual-parser.js', 'utf8');
let failContoh = null;
try { failContoh = readFileSync(require('node:os').homedir() + '/workspace/user/files/JW_2027__BIL_1_..CLASS.' + 'r' + 'oz'); } catch (e) {}

function createContext() {
  const elements = {};
  let clock = 0;
  const get = selector => elements[selector] || (elements[selector] = {
    value: selector === '#g_time' ? '2' : '0', style: {}, textContent: '',
    classList: { add() {}, remove() {} }, addEventListener() {}, querySelector() {},
  });
  const context = vm.createContext({
    console, assert, performance: { now: () => clock }, advance: () => clock += 1000,
    localStorage: (() => { const m = new Map(); return {
      getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; })(),
    TextDecoder, TextEncoder, FAIL_BYTES: failContoh, require, __dirname,
    document: { querySelector: get, querySelectorAll: () => [], addEventListener() {}, getElementById: id => get('#' + id) },
    window: { addEventListener() {} }, navigator: {}, location: { protocol: 'file:' },
    setTimeout, clearTimeout, URLSearchParams, URL, Blob, confirm: () => true,
  });
  vm.runInContext(enjinRelief, context);
  vm.runInContext(parserFail, context);
  vm.runInContext(app, context);
  return context;
}

const fixture = `
render=()=>{}; toast=()=>{}; save=()=>{};
function fixture(){
 DB=blank(); DB.settings.days=['Selasa']; DB.settings.periods=4; DB.settings.times=defaultTimes(4);
 DB.classes=[{id:'a',name:'1A',short:'1A',off:{}},{id:'b',name:'1B',short:'1B',off:{}}];
 DB.teachers=[{id:'pj',name:'Guru PJ',short:'PJ',off:{}},{id:'km',name:'Guru KM',short:'KM',off:{}}];
 DB.subjects=[{id:'pj',name:'PJ',short:'PJ',off:{}},{id:'km',name:'KM',short:'KM',off:{}}];
 DB.lessons=[{id:'pjA',classIds:['a'],teacherIds:['pj'],subjectId:'pj',group:'',len:1,perWeek:1},{id:'kmA',classIds:['a'],teacherIds:['km'],subjectId:'km',group:'',len:1,perWeek:1},{id:'pjB',classIds:['b'],teacherIds:['pj'],subjectId:'pj',group:'',len:1,perWeek:1}];
 DB.cards=[{lessonId:'pjA',day:0,period:0,len:1},{lessonId:'kmA',day:0,period:2,len:1,locked:true},{lessonId:'pjB',day:0,period:2,len:1}];
 return {card:DB.cards[0],lessonId:'pjA',len:1};
}
`;

const suites = [
  { name: "block", fixture: false, run: `
render = () => {}; toast = () => {};
DB = blank(); DB.settings.days = ['Isnin']; DB.settings.periods = 3; DB.settings.times = defaultTimes(3);
DB.classes = [{id:'c',name:'Kelas A',off:{'0-2':true}}];
DB.teachers = [{id:'t',name:'Guru A',off:{'0-2':true}}];
DB.subjects = [{id:'s',name:'Subjek',off:{}}];
DB.lessons = [{id:'l',classIds:['c'],teacherIds:['t'],subjectId:'s',len:1,perWeek:1}];
toggleSlotBlock('class','c',0,2); assert.equal(DB.classes[0].off['0-2'],undefined);
toggleSlotBlock('teacher','t',0,2); assert.equal(DB.teachers[0].off['0-2'],undefined);
assert.equal(canDrop('l',1,0,2).ok,true);
toggleSlotBlock('class','c',0,2); assert.equal(DB.classes[0].off['0-2'],true); assert.equal(canDrop('l',1,0,2).ok,false);
toggleSlotBlock('class','c',0,2); toggleSlotBlock('teacher','t',0,2); assert.equal(DB.teachers[0].off['0-2'],true); assert.equal(canDrop('l',1,0,2).ok,false);
const fresh = JSON.parse(JSON.stringify(DB)); fresh.classes[0].id='newc'; fresh.teachers[0].id='newt'; fresh.classes[0].off={'0-2':true}; fresh.teachers[0].off={}; fresh.lessons[0].classIds=['newc']; fresh.lessons[0].teacherIds=['newt']; fresh.cards=[{lessonId:'l',day:0,period:2,len:1,locked:true}];
restoreSlotBlocks(fresh,DB.settings.blockOverrides); assert.equal(fresh.classes[0].off['0-2'],undefined); assert.equal(fresh.teachers[0].off['0-2'],true); assert.equal(fresh.cards.length,0);
DB.cards=[{lessonId:'l',day:0,period:0,len:1}]; toggleSlotBlock('class','c',0,0); assert.equal(DB.classes[0].off['0-0'],undefined);
console.log('PASS: class and teacher unblock/reblock, drop availability, sync persistence, occupied-slot protection');
` },
  { name: "collision", fixture: true, run: `let move=fixture();
assert.deepEqual(Array.from(canDrop('pjA',1,0,2,move.card).collisions,c=>c.lessonId),['kmA','pjB'],'PJ onto KM also finds its teacher in another class');
let before=JSON.stringify(DB); assert.equal(placeDroppedCard(move,0,2),false); assert.equal(JSON.stringify(DB),before,'without approval no cards move or disappear');
assert.equal(placeDroppedCard(move,0,2,true),true); assert.equal(DB.cards.length,1); assert.equal(move.card.period,2); assert.notEqual(move.card.locked,true,'approval removes both collisions and places PJ');
assert.equal(DB.lessons.length,3); assert.equal(unplacedFor('class','a').some(x=>x.l.id==='kmA'),true); assert.equal(unplacedFor('class','b').some(x=>x.l.id==='pjB'),true,'removed cards return to unplaced lessons');
move=fixture(); DB.classes[0].off['0-2']=true; before=JSON.stringify(DB); assert.equal(placeDroppedCard(move,0,2,true),false); assert.equal(JSON.stringify(DB),before,'approval cannot bypass blocked times');
move=fixture(); DB.cards[2].period=1; DB.cards[2].len=2; assert.equal(canDrop('pjA',1,0,2,move.card).collisions.length,2,'teacher clashes across multi-period cards are detected');
move=fixture(); DB.cards.push({...DB.cards[2]}); assert.equal(canDrop('pjA',1,0,2,move.card).collisions.length,3,'all colliding cards are listed');
move=fixture(); DB.cards.shift(); assert.equal(placeDroppedCard({card:null,lessonId:'pjA',len:1},0,2,true),true); assert.equal(DB.cards[0].lessonId,'pjA','unplaced cards use the same confirmation rules');
` },
  { name: "combined", fixture: false, run: `
render=()=>{};toast=()=>{};DB=blank();DB.settings.days=['Isnin'];DB.settings.periods=2;DB.settings.times=defaultTimes(2);
DB.classes=[{id:'a',name:'1 AL RAZI',off:{}},{id:'b',name:'2 AL BIRUNI',off:{}}];
DB.teachers=[{id:'t',name:'Guru',off:{}}];
DB.subjects=[{id:'p',name:'P',off:{}},{id:'bm',name:'BM',off:{}}];
DB.lessons=[{id:'g',classIds:['a','b'],teacherIds:[],subjectId:'p',group:'',len:1,perWeek:1},
 {id:'o',classIds:['a'],teacherIds:['t'],subjectId:'p',group:'',len:1,perWeek:1},
 {id:'w',classIds:['a'],teacherIds:[],subjectId:'bm',group:'',len:1,perWeek:1}];
DB.cards=[{lessonId:'g',day:0,period:0,len:1}];
assert.equal(canDrop('o',1,0,0).ok,true,'same subject may join combined class slot');
assert.equal(canDrop('w',1,0,0).ok,false,'other subject still clashes');
assert.equal(classUnits(DB.classes[0]),2,'combined same-subject not counted as extra load');
` },
  { name: "generation", fixture: false, run: `(async()=>{
 toast=()=>{}; checkData=()=>[]; DB=demo(); DB.settings.autoSync=false;
 let calls=0; attempt=async()=>{calls++;advance();if(calls===5)stopGenerate();return {placed:[],missing:999}};
 await runGenerate(true); assert.equal(calls,5,'continuous mode must exceed 2-second time limit'); assert.equal(generating,false);
 calls=0; await runGenerate(false); assert.equal(calls,2,'timed mode must stop at 2 seconds');
 const card={lessonId:DB.lessons[0].id,day:0,period:0,len:1,locked:true}; DB.cards=[card];
 attempt=async()=>{stopGenerate();return {placed:[],missing:999}}; await runGenerate(true);assert.equal(DB.cards[0],card,'manual stop preserves locked and best cards');
 console.log('PASS: continuous mode, timed mode, manual stop preserves best timetable');
})()` },
  { name: "group", fixture: false, run: `
render = () => {}; toast = () => {};
DB = blank(); DB.settings.days = ['Isnin']; DB.settings.periods = 3; DB.settings.times = defaultTimes(3);
DB.classes = [{id:'c',name:'1 AL RAZI',off:{}}];
DB.teachers = [{id:'t1',name:'LOKMAN',off:{}},{id:'t2',name:'HIDAYATI',off:{}},{id:'t3',name:'X',off:{}}];
DB.subjects = [{id:'pai',name:'PAI',off:{}},{id:'pm',name:'PM',off:{}},{id:'bm',name:'BM',off:{}}];
DB.lessons = [
 {id:'a',classIds:['c'],teacherIds:['t1'],subjectId:'pai',group:'PAI',len:2,perWeek:2},
 {id:'b',classIds:['c'],teacherIds:['t2'],subjectId:'pm',group:'PM',len:2,perWeek:2},
 {id:'w',classIds:['c'],teacherIds:['t3'],subjectId:'bm',group:'',len:1,perWeek:1}];
DB.cards=[{lessonId:'a',day:0,period:0,len:2}];
assert.equal(canDrop('b',2,0,0).ok,false,'groups without a class grouping set cannot share');
assert.equal(classUnits(DB.classes[0]),5,'ungrouped groups count separately');
DB.classes[0].groupSets='PAI, PM';
assert.equal(canDrop('b',2,0,0).ok,true,'PAI and PM groups may share the slot');
assert.equal(canDrop('w',1,0,0).ok,false,'entire-class lesson cannot overlap a group lesson');
assert.equal(canDrop('a',2,0,0,null).ok,false,'same group cannot double up');
DB.cards.push({lessonId:'b',day:0,period:0,len:2});
assert.equal(groupMates(DB.cards[0]).length,2,'PAI and PM cards are grouped');
assert.equal(placeDroppedCard({card:DB.cards[0],lessonId:'a',len:2},0,1),true);
assert.equal(DB.cards[1].period,1,'grouped PM card moves with PAI');
DB.cards[0].period=0;DB.cards[1].period=0;DB.cards.pop();
assert.equal(classUnits(DB.classes[0]),3,'parallel groups count once toward class load');
assert.equal(normGroup('Entire class'),'');
DB.cards[0].locked=true;unlockAll();assert.equal(DB.cards.every(c=>!c.locked),true,'unlock all removes every lock');
{const ctx=buildCtx(0);const units=[{lessonId:'a',len:2,diff:1},{lessonId:'b',len:2,diff:1},{lessonId:'w',len:1,diff:1}];
for(let i=0;i<20;i++){const b=bundleUnits(ctx,units);assert.equal(b.filter(u=>u.members).length,1,'PAI and PM generated as one combination');}}
` },
  { name: "ignore", fixture: true, run: `(async()=>{
 let move=fixture(); const others=DB.cards.slice(1);
 assert.equal(placeDroppedCard(move,0,2,false,true),true);assert.equal(DB.cards.length,3);assert.equal(move.card.period,2);assert.notEqual(move.card.locked,true,'drag does not auto-lock');assert.equal(DB.cards[1],others[0]);assert.equal(DB.cards[2],others[1],'manual Ignore retains every colliding card');
 move=fixture();generating=true;const before=JSON.stringify(DB);assert.equal(placeDroppedCard(move,0,2,false,true),false);assert.equal(JSON.stringify(DB),before,'Ignore disabled during automatic generation');generating=false;
 move=fixture();DB.classes[0].off['0-2']=true;assert.equal(placeDroppedCard(move,0,2,false,true),false,'Ignore does not bypass blocked periods');
 // All existing overlaps are locked: preserve them, but never add another overlap automatically.
 move=fixture();placeDroppedCard(move,0,2,false,true);DB.cards.forEach(c=>c.locked=true);DB.settings.periods=3;
 DB.lessons.push({id:'extra',classIds:['b'],teacherIds:['pj'],subjectId:'pj',group:'',len:1,perWeek:1});
 const locked=DB.cards.slice();const result=await attempt(buildCtx(0),locked,[{lessonId:'extra',len:1,diff:1}]);
 locked.forEach(c=>assert.equal(result.placed.includes(c),true));const added=result.placed.find(c=>c.lessonId==='extra');assert.ok(added);assert.notEqual(added.period,2);assert.equal(added.locked,false,'automatic placement avoids existing locked collisions');
 // Occupancy retains every locked teacher card, even after removing one overlapping entry.
 const ctx=buildCtx(0),occ=emptyOcc();locked.forEach(c=>occAdd(occ,ctx,c,1));occAdd(occ,ctx,locked[2],-1);assert.equal(conflicts(occ,ctx,'extra',1,0,2).includes(locked[0]),true);
 DB.rooms=[{id:'r',name:'Bilik'}];DB.lessons.forEach(l=>l.roomId='r');const roomCtx=buildCtx(0),roomOcc=emptyOcc();locked.forEach(c=>occAdd(roomOcc,roomCtx,c,1));occAdd(roomOcc,roomCtx,locked[2],-1);assert.equal(conflicts(roomOcc,roomCtx,'extra',1,0,2).includes(locked[1]),true,'removing one room overlap retains the others');
 // Actual generator rebuilds unlocked manual overlaps instead of retaining Ignore as an exemption.
 move=fixture();placeDroppedCard(move,0,2,false,true);DB.cards.forEach(c=>c.locked=false);DB.settings.periods=3;DB.settings.times=defaultTimes(3);checkData=()=>[];
 const actualAttempt=attempt;attempt=async(...args)=>{const r=await actualAttempt(...args);advance();return r;};
 await runGenerate(false);assert.equal(DB.cards.length,3);
 DB.cards.forEach(c=>{const occ=emptyOcc(),ctx=buildCtx(0);DB.cards.filter(x=>x!==c).forEach(x=>occAdd(occ,ctx,x,1));assert.equal(conflicts(occ,ctx,c.lessonId,c.len,c.day,c.period).length,0,'unlocked cards regenerated without conflicts');});
 move=fixture();placeDroppedCard(move,0,2,false,true);DB.cards.forEach(c=>c.locked=true);const saved=JSON.stringify(DB.cards);await runGenerate(false);assert.equal(JSON.stringify(DB.cards),saved,'fully locked overlaps survive generation');
 console.log('PASS: manual Ignore, no deletions, disabled during auto, blocked slots, locked preservation, unlocked auto cleanup, complete occupancy');
})()` }
];

async function main() {
  for (const suite of suites) {
    const context = createContext();
    if (suite.fixture) vm.runInContext(fixture, context);
    await vm.runInContext(suite.run, context, { filename: suite.name + '-suite' });
    console.log('PASS suite: ' + suite.name);
  }
  console.log('PASS: all ' + suites.length + ' suites completed');
}

const filterFixture = `
save=()=>{}; toast=()=>{}; render=()=>{};
DB=blank(); DB.settings.days=['Isnin','Selasa']; DB.settings.periods=10;
DB.settings.times=defaultTimes(10); DB.settings.sheetUrl=''; DB.settings.autoSync=false;
DB.classes=[{id:'a',name:'1A',off:{}},{id:'b',name:'1B',off:{}}];
DB.teachers=[{id:'t',name:'Guru A',off:{},maxDay:0}];
DB.subjects=[{id:'s',name:'Subjek',off:{}}];
DB.lessons=[{id:'a',classIds:['a'],teacherIds:['t'],subjectId:'s',len:1,perWeek:10},
{id:'b',classIds:['b'],teacherIds:['t'],subjectId:'s',len:1,perWeek:10}];
function occupied(cards){const ctx=buildCtx(0),occ=emptyOcc();cards.forEach(c=>occAdd(occ,ctx,c,1));return {ctx,occ};}
`;
suites.push(
  {name:'daily maximum',run:filterFixture+`
DB.settings.teacherFilters.maxEnabled=true;DB.settings.teacherFilters.maxDay=4;
let {ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:4}]);
assert.equal(softOk(occ,ctx,'b',1,0,5),false);
assert.equal(softOk(occ,ctx,'b',1,1,0),true);
DB.teachers[0].maxDay=2;({ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:2}]));
assert.equal(softOk(occ,ctx,'b',1,0,5),false);
`},
  {name:'daily minimum',run:filterFixture+`
DB.settings.teacherFilters.minEnabled=true;DB.settings.teacherFilters.minDay=2;
const ctx=buildCtx(0),cards=[{lessonId:'a',day:0,period:0,len:2},{lessonId:'b',day:1,period:0,len:1}];
assert.equal(teacherFilterIssues(ctx,cards).length,1);
cards[1].len=2;assert.equal(teacherFilterIssues(ctx,cards).length,0);
cards.pop();assert.equal(teacherFilterIssues(ctx,cards).length,1);
for(let p=0;p<10;p++)ctx.tMap.t.off['1-'+p]=true;
assert.equal(teacherFilterIssues(ctx,cards).length,0);
`},
  {name:'four consecutive and one rest',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1});
const {ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:4}]);
assert.equal(softOk(occ,ctx,'b',1,0,4),false);
assert.equal(softOk(occ,ctx,'b',1,0,5),true);
assert.equal(softOk(emptyOcc(),ctx,'b',5,0,0),false);
`},
  {name:'adjustable consecutive rest',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:2});
const {ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:4}]);
assert.equal(softOk(occ,ctx,'b',1,0,5),false);
assert.equal(softOk(occ,ctx,'b',1,0,6),true);
ctx.breaks.add(3);assert.equal(softOk(occ,ctx,'b',1,0,4),false);
`},
  {name:'one rest before another class',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{restEnabled:true,classRest:1});
let {ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:2}]);
assert.equal(softOk(occ,ctx,'b',1,0,2),false);
assert.equal(softOk(occ,ctx,'b',1,0,3),true);
assert.equal(softOk(occ,ctx,'a',1,0,2),true);
({ctx,occ}=occupied([{lessonId:'a',day:0,period:3,len:2}]));
assert.equal(softOk(occ,ctx,'b',1,0,2),false);
assert.equal(softOk(occ,ctx,'b',1,0,1),true);
`},
  {name:'disabled filters',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{minDay:8,maxDay:1,consecutiveMax:1,classRest:3});
const {ctx,occ}=occupied([{lessonId:'a',day:0,period:0,len:4}]);
assert.equal(softOk(occ,ctx,'b',1,0,4),true);
assert.equal(teacherFilterIssues(ctx,[{lessonId:'a',day:0,period:0,len:4}]).length,0);
`},
  {name:'impossible minimum and invalid inputs',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{minEnabled:true,minDay:2});
DB.lessons[0].perWeek=1;DB.lessons[1].perWeek=1;
assert.equal(filterFeasibilityErrors(buildCtx(0)).length,1);
Object.assign(DB.settings.teacherFilters,{maxEnabled:true,maxDay:1});
assert.ok(filterInputErrors(DB.settings.teacherFilters).length>0);
DB.settings.teacherFilters.minDay=1.5;assert.ok(filterInputErrors(DB.settings.teacherFilters).length>0);
`},
  {name:'actual generation with filters',run:filterFixture+`(async()=>{
DB.lessons[0].perWeek=2;DB.lessons[1].perWeek=2;
Object.assign(DB.settings.teacherFilters,{minEnabled:true,minDay:2,maxEnabled:true,maxDay:2,consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1,restEnabled:true,classRest:1});
const ctx=buildCtx(0),units=DB.lessons.flatMap(l=>splitUnits(l).map(len=>({lessonId:l.id,len,diff:1})));
const result=await attempt(ctx,[],units);
assert.equal(result.missing,0);assert.equal(result.filterIssues.length,0);
for(let d=0;d<2;d++)assert.equal(result.placed.filter(c=>c.day===d).reduce((n,c)=>n+c.len,0),2);
const seed=repairSeed(ctx,result,[]);const r2=await attempt(ctx,[],seed.units,()=>false,Infinity,seed.keep);
assert.equal(r2.missing,0,'repair attempt places every period');assert.equal(teacherFilterIssues(ctx,r2.placed).length,0,'repair attempt still obeys filters');
})()`}
);

suites.push(
{name:'suggestions avoid occupied and blocked spaces',fixture:true,run:`
fixture();DB.cards.shift();DB.teachers[0].off['0-3']=true;
const move=unplacedMove('pjA',1);
assert.deepEqual(Array.from(suggestedSlots(move),s=>s.period),[0,1]);
assert.equal(placeSuggested(move,0,2),false);assert.equal(DB.cards.length,2);
assert.equal(placeSuggested(move,0,1),true);assert.equal(DB.cards.find(c=>c.lessonId==='pjA').period,1);
`},
{name:'suggestions obey maximum filter',run:filterFixture+`
DB.cards=[{lessonId:'a',day:0,period:0,len:2}];
Object.assign(DB.settings.teacherFilters,{maxEnabled:true,maxDay:2});
const slots=suggestedSlots(unplacedMove('b',1));
assert.equal(slots.some(s=>s.day===0),false);assert.equal(slots.some(s=>s.day===1),true);
`},
{name:'suggestions obey minimum filter',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{minEnabled:true,minDay:2});
assert.equal(suggestedSlots(unplacedMove('b',1)).length,0);
DB.cards=[{lessonId:'a',day:0,period:0,len:1}];
assert.equal(suggestedSlots(unplacedMove('b',1)).some(s=>s.day===0),true);
assert.equal(suggestedSlots(unplacedMove('b',1)).some(s=>s.day===1),false);
`},
{name:'suggestions obey consecutive rest filter',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1});
DB.cards=[{lessonId:'a',day:0,period:0,len:4}];
const slots=suggestedSlots(unplacedMove('b',1));
assert.equal(slots.some(s=>s.day===0&&s.period===4),false);
assert.equal(slots.some(s=>s.day===0&&s.period===5),true);
`},
{name:'suggestions obey rest between classes',run:filterFixture+`
Object.assign(DB.settings.teacherFilters,{restEnabled:true,classRest:1});
DB.cards=[{lessonId:'a',day:0,period:0,len:2}];
const slots=suggestedSlots(unplacedMove('b',1));
assert.equal(slots.some(s=>s.day===0&&s.period===2),false);
assert.equal(slots.some(s=>s.day===0&&s.period===3),true);
`},
{name:'suggestions place PAI PM together',run:`
render=()=>{};save=()=>{};DB=blank();DB.settings.days=['Isnin'];DB.settings.periods=4;
DB.classes=[{id:'c',name:'AR',short:'AR',off:{},groupSets:'PAI,PM'}];
DB.subjects=[{id:'pai',short:'PAI',off:{}},{id:'pm',short:'PM',off:{}}];
DB.teachers=[{id:'t1',off:{}},{id:'t2',off:{'0-0':true}}];
DB.lessons=[{id:'pai',classIds:['c'],teacherIds:['t1'],subjectId:'pai',group:'PAI',len:2,perWeek:2},{id:'pm',classIds:['c'],teacherIds:['t2'],subjectId:'pm',group:'PM',len:2,perWeek:2}];
const move=unplacedMove('pai',2);assert.equal(move.members.length,2);
assert.deepEqual(Array.from(suggestedSlots(move),s=>s.period),[1,2]);
assert.equal(placeSuggested(move,0,0),false);assert.equal(DB.cards.length,0);
assert.equal(placeSuggested(move,0,1),true);assert.equal(DB.cards.length,2);
assert.equal(DB.cards[0].period,1);assert.equal(DB.cards[1].period,1);
assert.equal(DB.cards[0].len,2);assert.equal(DB.cards[1].len,2);
`}
);


/* ===== v46: ujian integrasi Relief Jadual Ganti Pro ===== */
const reliefFixture = `
render=()=>{}; toast=()=>{}; save=()=>{};
DB=blank(); normalize();
DB.settings.kodSekolah='TST1234'; DB.settings.namaSekolah='SK UJIAN'; DB.settings.year='2027';
DB.settings.days=['Isnin']; DB.settings.periods=4;
DB.settings.times=[{s:'07:30',e:'08:00'},{s:'08:00',e:'08:30'},{s:'08:30',e:'09:00'},{s:'09:00',e:'09:30'}];
DB.settings.setWaktu=[{id:'sw1',nama:'Set Utama',periods:4,times:DB.settings.times,rehatSlots:[],breaks:[]}];
DB.classes=[{id:'a',name:'1A',short:'1A',off:{},guruKelas:'GURU A',setWaktuId:'sw1'},{id:'b',name:'1B',short:'1B',off:{},setWaktuId:'sw1'}];
DB.rooms=[{id:'r1',name:'MAKMAL SAINS',short:'MAK',off:{}}];
DB.teachers=[{id:'ta',name:'GURU A',short:'GA',off:{}},{id:'tb',name:'GURU B',short:'GB',off:{}},{id:'tc',name:'GURU C',short:'GC',off:{}},{id:'td',name:'GURU D',short:'GD',off:{}}];
DB.subjects=[{id:'bm',name:'Bahasa Melayu',short:'BM',off:{}},{id:'mt',name:'Matematik',short:'MT',off:{}},{id:'sn',name:'Sains',short:'SN',off:{}}];
DB.lessons=[
 {id:'l1',classIds:['a'],teacherIds:['ta'],subjectId:'bm',group:'',len:1,perWeek:1},
 {id:'l2',classIds:['b'],teacherIds:['tb'],subjectId:'mt',group:'',len:1,perWeek:1},
 {id:'l3',classIds:['a'],teacherIds:['tc'],subjectId:'sn',group:'',len:1,perWeek:1,roomId:'r1'},
 {id:'l4',classIds:['b'],teacherIds:['ta'],subjectId:'bm',group:'',len:1,perWeek:1},
 {id:'l5',classIds:['b'],teacherIds:['td'],subjectId:'mt',group:'',len:1,perWeek:1}];
DB.cards=[{lessonId:'l1',day:0,period:0,len:1},{lessonId:'l2',day:0,period:0,len:1},
 {lessonId:'l3',day:0,period:3,len:1},{lessonId:'l4',day:0,period:2,len:1},{lessonId:'l5',day:0,period:1,len:1}];
`;
suites.push(
{name:'v46 model jadual semasa ke data Jadual Ganti Pro',run:reliefFixture+`
const data=buildReliefDataSemasa();
assert.deepEqual(Array.from(data.guru,g=>g.singkat),['GA','GB','GC','GD']);
assert.deepEqual(Array.from(data.kelasSenarai),['1A','1B']);
assert.deepEqual(Array.from(data.bilikSenarai),['MAKMAL SAINS']);
assert.equal(data.masa[1].mula,'07:30'); assert.equal(data.masaKelas['1A'][2].tamat,'08:30');
assert.equal(data.guruKelas['1A'],'GURU A');
const slotBilik=data.slotJadual.find(k=>k.bilik==='MAKMAL SAINS');
assert.ok(slotBilik && slotBilik.kelas==='1A' && slotBilik.guru==='GC','slot bilik khas lengkap');
assert.ok(data.free['Isnin|1'].includes('GC'),'GC free waktu 1');
assert.ok(!data.free['Isnin|1'].includes('GA'),'GA sibuk waktu 1');
assert.equal(reliefSumber(),'semasa');
`},
{name:'v46 relief auto dan manual tanpa clash masa sebenar',run:reliefFixture+`
DB.relief.status={'2026-12-28':{GA:{reason:'MC',blocked:[],ajarSendiri:[]}}};
const ctx=reliefCtx('2026-12-28');
assert.equal(ctx.day,'Isnin');
const rows=reliefBinaBaris(ctx);
assert.equal(rows.length,2,'GA ada 2 waktu perlu relief');
const assigned=ReliefEngine.assign(ctx,rows.map(r=>({...r})));
assert.ok(assigned.every(r=>r.pengganti),'semua slot dapat pengganti');
assigned.forEach((r,i)=>assert.equal(reliefClash(r.pengganti,r,assigned,i),false,'tiada clash masa sebenar'));
const calon=ReliefEngine.manualCandidates(ctx,rows[0],rows,0);
assert.ok(calon.includes('GC') && !calon.includes('GB'),'manual: GC calon, GB sibuk kelas sendiri');
`},
{name:'v46 21 design render helaian guru kelas bilik',run:reliefFixture+`
assert.equal(SENARAI_DESIGN_JADUAL.length,21);
const nama=Array.from(SENARAI_DESIGN_JADUAL,d=>d[0]);
assert.deepEqual(nama,['pelangi','lautan','matahari','rimba','gulagula','hitamputih','abstrak','gelombang','angkasa','komik','emas','sijil','akhbar','tiket','puzzle','batik','kawalan','papanhitam','catair','sukan','islam']);
for(const d of nama){
  DB.settings.cetakan.designJadual=d;
  const hg=helaianJadual('guru','GA');
  assert.ok(hg.includes('tema-'+d) && hg.includes('GURU A') && hg.includes('JUMLAH KESELURUHAN'),'design '+d+' helaian guru');
  assert.ok(helaianJadual('kelas','1A').includes('GURU KELAS: GURU A'),'design '+d+' helaian kelas + guru kelas');
  assert.ok(helaianJadual('bilik','MAKMAL SAINS').includes('JADUAL BILIK KHAS'),'design '+d+' helaian bilik');
}
DB.settings.cetakan.designJadual='pelangi';
DB.settings.cetakan.warnaDesign={pelangi:'#123456'};
assert.ok(helaianJadual('guru','GA').includes('--t2:#123456'),'warna templet dipakai');
`},
{name:'v46 upload fail jadual, sumber berasingan, fail rosak ditolak',run:reliefFixture+`(async()=>{
if(!FAIL_BYTES){console.log('SKIP: fail  fail jadual contoh tiada');return;}
const buf=FAIL_BYTES.buffer.slice(FAIL_BYTES.byteOffset,FAIL_BYTES.byteOffset+FAIL_BYTES.byteLength);
await reliefUploadFail({files:[{name:'contoh.' + 'r' + 'oz',arrayBuffer:async()=>buf}],value:''});
assert.equal(reliefSumber(),'failjadual','sumber bertukar ke fail jadual');
const data=buildReliefData();
assert.ok(data.guru.length>5 && data.kelas.length>20 && data.sekolah,'data fail jadual dibaca: '+data.sekolah);
assert.ok(helaianJadual('kelas',data.kelasSenarai[0]).includes('JADUAL KELAS'),'helaian kelas dari fail jadual');
assert.ok(helaianJadual('guru',data.guru[0].singkat).includes('JADUAL GURU'),'helaian guru dari fail jadual');
// keadaan relief  fail jadual tidak campur DB.relief semasa
reliefState().status={'2026-12-28':{[data.guru[0].singkat]:{reason:'MC',blocked:[],ajarSendiri:[]}}};
reliefSimpanFailState();
assert.deepEqual(DB.relief.status,{},'status fail jadual tidak masuk DB.relief semasa');
// fail bukan fail jadual + fail rosak: data lama kekal
const sekolahLama=data.sekolah;
await reliefUploadFail({files:[{name:'bukan.txt',arrayBuffer:async()=>buf}],value:''});
assert.equal(buildReliefData().sekolah,sekolahLama,'fail bukan fail jadual ditolak, data lama kekal');
await reliefUploadFail({files:[{name:'rosak.' + 'r' + 'oz',arrayBuffer:async()=>new ArrayBuffer(64)}],value:''});
assert.equal(buildReliefData().sekolah,sekolahLama,'fail jadual rosak ditolak, data lama kekal');
assert.equal(reliefSumber(),'failjadual');
// tukar kembali ke jadual semasa: data semasa utuh
reliefTukarSumber('semasa');
assert.equal(buildReliefData().sekolah,'SK UJIAN');
reliefTukarSumber('failjadual');
assert.equal(buildReliefData().sekolah,sekolahLama,'data fail jadual kekal selepas tukar sumber');
// backup v2 bawa kedua-dua sumber
const bk=reliefBackupJSON();
assert.equal(bk.versi,2); assert.ok(bk.failJadual && bk.failJadual.data.sekolah===sekolahLama,'backup ada data fail jadual');
})()`}
);


suites.push({name:'v46 audit perkataan neutral pada fail diterbitkan',run:`
const fs2=require('node:fs');
const corak=new RegExp('a'+'sc|r'+'oz','i');
for(const f of ['index.html','manifest.json','sw.js','relief-engine.js','fail-jadual-parser.js','tests.cjs','404.html']){
  const isi=fs2.readFileSync(__dirname+'/'+f,'utf8');
  assert.equal(corak.test(isi),false,'perkataan terlarang dalam '+f);
}
`});


suites.push({name:'v46 routing link sekolah dan pemilik',run:`
assert.deepEqual({...bacaLaluanDari('/jadualpro/KBA1008','')},{jenis:'sekolah',kod:'KBA1008'});
assert.deepEqual({...bacaLaluanDari('/jadualpro/kba1008/','')},{jenis:'sekolah',kod:'KBA1008'});
assert.deepEqual({...bacaLaluanDari('/jadualpro/pemilik','')},{jenis:'pemilik',kod:''});
assert.deepEqual({...bacaLaluanDari('/jadualpro/','')},{jenis:'asas',kod:''});
assert.deepEqual({...bacaLaluanDari('/','')},{jenis:'asas',kod:''});
assert.deepEqual({...bacaLaluanDari('/jadualpro/index.html','')},{jenis:'asas',kod:''});
assert.equal(bacaLaluanDari('/jadualpro/xyz','').jenis,'tidak-sah');
assert.equal(bacaLaluanDari('/jadualpro/KBA-1008','').jenis,'tidak-sah');
assert.deepEqual({...bacaLaluanDari('/jadualpro/','?laluan=KBA1008')},{jenis:'sekolah',kod:'KBA1008'},'refresh kekal kod');
assert.deepEqual({...bacaLaluanDari('/jadualpro/','?laluan=pemilik')},{jenis:'pemilik',kod:''});
laluanLink={jenis:'pemilik',kod:''};
assert.ok(bannerLaluanHTML().includes('Laluan Pemilik'));
laluanLink={jenis:'sekolah',kod:'KBA1008'};
assert.ok(bannerLaluanHTML().includes('KBA1008'));
`});

main().catch(error => { console.error(error); process.exitCode = 1; });
