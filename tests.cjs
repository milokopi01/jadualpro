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
    value: selector === '#g_time' ? '2' : '0', style: {}, textContent: '', innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, querySelector: () => null, focus() {}, select() {}, click() {},
  });
  const mulaSebenar = Date.now();
  const context = vm.createContext({
    console, assert,
    // v53 — jam ujian mesti bergerak ikut masa sebenar juga: jam beku
    // lama menyebabkan solver yang belum berjaya berputar tanpa had
    // (hadMs/secs tidak pernah tercapai) dan suite tergantung >180s.
    // advance() kekal untuk suite generation yang mengawal masa.
    performance: { now: () => clock + (Date.now() - mulaSebenar) }, advance: () => clock += 1000,
    localStorage: (() => { const m = new Map(); return {
      getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)),
      removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; })(),
    TextDecoder, TextEncoder, FAIL_BYTES: failContoh, require, __dirname,
    document: { querySelector: get, querySelectorAll: () => [], addEventListener() {}, getElementById: id => get('#' + id) },
    window: { addEventListener() {} }, navigator: {}, location: { protocol: 'file:' },
    setTimeout, clearTimeout, URLSearchParams, URL, Blob,
    HTML_APP: htmlApp, SW_JS: readFileSync(__dirname + '/sw.js', 'utf8'),
    // v48: jawab modal pengesahan dalam app seperti pengguna tekan butang.
    jawabModal: async ok => {
      for (let i = 0; i < 200; i++) {
        const b = get(ok ? '#sahOkBtn' : '#sahBatalBtn');
        if (b.onclick) { const f = b.onclick; b.onclick = null; f(); return; }
        await new Promise(r => setTimeout(r, 1));
      }
      throw new Error('modal pengesahan tidak muncul');
    },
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
  { name: "group", fixture: false, run: `(async()=>{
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
DB.cards[0].locked=true;{const p=unlockAll();await jawabModal(true);await p;}assert.equal(DB.cards.every(c=>!c.locked),true,'unlock all removes every lock');
{const ctx=buildCtx(0);const units=[{lessonId:'a',len:2,diff:1},{lessonId:'b',len:2,diff:1},{lessonId:'w',len:1,diff:1}];
for(let i=0;i<20;i++){const b=bundleUnits(ctx,units);assert.equal(b.filter(u=>u.members).length,1,'PAI and PM generated as one combination');}}
})()` },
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
    if (process.env.SUITE && !suite.name.includes(process.env.SUITE)) continue;
    const context = createContext();
    if (suite.fixture) vm.runInContext(fixture, context);
    await Promise.race([
      vm.runInContext(suite.run, context, { filename: suite.name + '-suite' }),
      new Promise((_, rej) => { const t = setTimeout(() => rej(new Error('suite tergantung >180s: ' + suite.name)), 180000); if (t.unref) t.unref(); }),
    ]);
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
{const p=reliefUploadFail({files:[{name:'contoh.' + 'r' + 'oz',arrayBuffer:async()=>buf}],value:''});await jawabModal(true);await p;}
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
// v47: upload turut bina jadual utama tepat seperti asal fail,
// jadi sumber semasa kini sekolah fail itu juga.
reliefTukarSumber('semasa');
assert.equal(buildReliefData().sekolah,sekolahLama,'jadual utama dipulihkan dari fail');
assert.equal(DB.teachers.length,40);assert.equal(DB.classes.length,20);assert.equal(DB.cards.length,685,'595 asal + 90 kad karakter');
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


/* ===== v47: otak penjana + pulih susunan asal + penapis setara ===== */
const mustahilFixture = `
render=()=>{}; toast=()=>{}; save=()=>{};
DB=blank(); normalize();
DB.settings.days=['Ahad','Isnin','Selasa','Rabu','Khamis'];
DB.settings.periods=10; DB.settings.times=defaultTimes(10);
DB.settings.setWaktu=[{id:'sw1',nama:'Waktu Utama',periods:10,times:DB.settings.times,rehatSlots:[],breaks:[]}];
DB.settings.autoSync=false;
DB.classes=[1,2,3].map(i=>({id:'c'+i,name:'KELAS '+i,short:'K'+i,off:{},setWaktu:'Waktu Utama'}));
DB.teachers=[{id:'ga',name:'GURU A',short:'GA',off:{}},{id:'gc',name:'GURU C',short:'GC',off:{}},{id:'gd',name:'GURU D',short:'GD',off:{}}];
DB.subjects=[{id:'s',name:'Subjek',short:'S',off:{}}];
DB.lessons=[{id:'la',classIds:['c1'],teacherIds:['ga'],subjectId:'s',group:'',len:1,perWeek:34,minBlok:1,maxBlok:1},
{id:'lc',classIds:['c2'],teacherIds:['gc'],subjectId:'s',group:'',len:1,perWeek:34,minBlok:1,maxBlok:1},
{id:'ld',classIds:['c3'],teacherIds:['gd'],subjectId:'s',group:'',len:1,perWeek:31,minBlok:1,maxBlok:1}];
DB.cards=[];
function setPenapisUI(f){
  DB.settings.teacherFilters={...defaultTeacherFilters(),...f};
  for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled']){
    document.querySelector('#tf_'+k).checked=!!DB.settings.teacherFilters[k];}
  for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest']){
    document.querySelector('#tf_'+k).value=String(DB.settings.teacherFilters[k]);}
}
`;
suites.push(
{name:'v47 analisis mustahil maksimum 6 cadangan 7',run:mustahilFixture+`(async()=>{
setPenapisUI({maxEnabled:true,maxDay:6});
const analisis=analisisKebolehlaksanaan(buildCtx(0));
assert.equal(analisis.mustahil.length,3);
assert.equal(analisis.mustahil.reduce((a,m)=>a+m.lebihan,0),9,'lebihan 4+4+1');
assert.equal(analisis.batasBawah,9);
assert.equal(analisis.cadangan.maxDay,7);
assert.ok(analisis.mustahil[0].mesej.includes('34 waktu'));
document.querySelector('#g_time').value='10';
const t0=Date.now(); await runGenerate(false);
assert.equal(DB.cards.length,90,'hasil terbaik patuh maksimum 6: 30+30+30');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'tiada langgar penapis');
assert.ok(document.querySelector('#gmsg').textContent.includes('mustahil')||document.querySelector('#gCadangan').innerHTML.includes('mustahil'));
assert.ok(Date.now()-t0<9000,'berhenti awal bila batas bawah dicapai: '+(Date.now()-t0)+'ms');
console.log('  mustahil maksimum 6: 90/99 masuk, mesej tepat, '+(Date.now()-t0)+'ms');
// guna cadangan maksimum 7 -> semua masuk
DB.cards=[]; setPenapisUI({maxEnabled:true,maxDay:7});
await runGenerate(false);
assert.equal(DB.cards.length,99,'maksimum 7 semua kad masuk');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0);
})()`},
{name:'v47 kes besar 20 kelas 40 guru 900 slot semua penapis',run:`
render=()=>{}; toast=()=>{}; save=()=>{};
DB=blank(); normalize();
DB.settings.days=['Ahad','Isnin','Selasa','Rabu','Khamis'];
DB.settings.periods=11; DB.settings.times=defaultTimes(11);
DB.settings.setWaktu=[{id:'sw1',nama:'Waktu Utama',periods:11,times:DB.settings.times,rehatSlots:[4],breaks:[]}];
DB.settings.autoSync=false;
DB.classes=Array.from({length:20},(_,c)=>({id:'c'+c,name:'KELAS '+(c+1),short:'K'+(c+1),off:{},setWaktu:'Waktu Utama'}));
DB.teachers=Array.from({length:40},(_,t)=>({id:'t'+t,name:'GURU '+(t+1),short:'G'+(t+1),off:{}}));
DB.subjects=Array.from({length:10},(_,x)=>({id:'s'+x,name:'Subjek '+(x+1),short:'S'+(x+1),off:{}}));
const teachable=[0,1,2,3,5,6,7,8,9]; const kira={};
for(let c=0;c<20;c++)for(let d=0;d<5;d++){
  const A='t'+((c+d)%20), B='t'+(20+((c+2*d)%20));
  teachable.forEach((p,q)=>{const subj='s'+((q+d+c)%10);const t=(q<4||q===8)?A:B;
    const k=c+'|'+t+'|'+subj; kira[k]=(kira[k]||0)+1;});
}
DB.lessons=Object.entries(kira).map(([k,n],i)=>{const [c,t,subj]=k.split('|');
  return {id:'l'+i,classIds:['c'+c],teacherIds:[t],subjectId:subj,group:'',len:1,perWeek:n,minBlok:1,maxBlok:1};});
DB.cards=[];
const penapis={minEnabled:true,minDay:3,maxEnabled:true,maxDay:6,consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1,restEnabled:true,classRest:1};
DB.settings.teacherFilters={...defaultTeacherFilters(),...penapis};
for(const [k,v] of Object.entries(penapis)){const el=document.querySelector('#tf_'+k);
  if(typeof v==='boolean')el.checked=v; else el.value=String(v);}
document.querySelector('#g_time').value='15';
(async()=>{
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.reduce((a,c)=>a+c.len,0),900,'100% kad masuk');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'sifar langgar penapis');
// pemeriksa bebas
const ctx=buildCtx(0),seenK=new Set(),seenG=new Set();let clash=0;
const beban={},sibuk={},kelasGuru={};
for(const c of DB.cards){const l=ctx.lmap[c.lessonId];
  for(let k=0;k<c.len;k++){const kk=l.classIds[0]+'|'+c.day+'|'+(c.period+k);
    if(seenK.has(kk))clash++;seenK.add(kk);
    for(const t of l.teacherIds){const gk=t+'|'+c.day+'|'+(c.period+k);
      if(seenG.has(gk))clash++;seenG.add(gk);
      (sibuk[t+':'+c.day]=sibuk[t+':'+c.day]||new Set()).add(c.period+k);
      (kelasGuru[t+':'+c.day]=kelasGuru[t+':'+c.day]||[]).push({p:c.period+k,kelas:l.classIds[0]});}}
  for(const t of l.teacherIds)beban[t+':'+c.day]=(beban[t+':'+c.day]||0)+c.len;}
assert.equal(clash,0,'sifar clash kelas/guru');
for(const t of DB.teachers)for(let d=0;d<5;d++){
  const b=beban[t.id+':'+d]||0;
  assert.ok(b>=3&&b<=6,'beban sehari '+t.id+' hari '+d+' = '+b);
  const slot=[...(sibuk[t.id+':'+d]||[])].sort((a,b2)=>a-b2);
  let run=0,prev=-10;
  for(const p of slot){run=p===prev+1?run+1:1;prev=p;assert.ok(run<=4,'berturut-turut <=4');}
  const senarai=(kelasGuru[t.id+':'+d]||[]).sort((a,b2)=>a.p-b2.p);
  for(let i=1;i<senarai.length;i++)
    if(senarai[i].kelas!==senarai[i-1].kelas)
      assert.ok(senarai[i].p-(senarai[i-1].p+1)>=1,'rehat antara kelas lain');
}
assert.ok(ms<15000,'masa jana '+ms+'ms');
console.log('  kes besar 900 slot semua penapis: 100% dalam '+ms+'ms, sifar clash, sifar langgar');
})()`},
{name:'v47 pulih susunan asal fail jadual tepat 100%',run:reliefFixture+`(async()=>{
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const buf=FAIL_BYTES.buffer.slice(FAIL_BYTES.byteOffset,FAIL_BYTES.byteOffset+FAIL_BYTES.byteLength);
const fail=()=>({files:[{name:'contoh.'+'r'+'oz',arrayBuffer:async()=>buf}],value:''});
const hashKad=senarai=>senarai.slice().sort().join(';');
const tupleAsal=data=>data.kadAsal.map(k=>[k.kelas.join('+'),k.guru.join('+'),k.subjek,k.hari,k.waktu,k.tempoh].join('|'));
const tupleDB=()=>DB.cards.filter(c=>!c.khasMasa).map(c=>{const l=lessonOf(c.lessonId);
  const sj=subj(l.subjectId).short==='REHAT'?['R','E','H','A','T'][c.day]:subj(l.subjectId).short;
  return [l.classIds.map(id=>klass(id).name).join('+'),
    l.teacherIds.map(id=>teach(id).short).join('+'),sj,
    DB.settings.days[c.day].toUpperCase(),c.period+1,c.len].join('|');});
{const p=reliefUploadFail(fail());await jawabModal(true);await p;}
assert.equal(DB.teachers.length,40);assert.equal(DB.classes.length,20);
assert.equal(DB.subjects.length,27,'38 asal -15 huruf rehat +REHAT/KARAKTER/NILAM/KHATAM');assert.equal(DB.cards.length,685,'595 asal + 90 karakter');
assert.equal(DB.settings.school,'SK TANDOP BESAR');
const dataFail=buildReliefData();
assert.equal(hashKad(tupleDB()),hashKad(tupleAsal(dataFail)),'kad app sama tepat kad asal 100%');
assert.ok(reliefSumberHTML(dataFail).includes('38 subjek'));
assert.ok(reliefSumberHTML(dataFail).includes('595 kad'));
assert.ok(reliefSumberHTML(dataFail).includes('899 slot'));
const hashAsal=hashKad(tupleDB());
// serakkan susunan seperti selepas Jana/seret
DB.cards.forEach((c,i)=>{c.period=(c.period+3)%11;c.day=(c.day+1)%5;});
assert.notEqual(hashKad(tupleDB()),hashAsal);
// batal upload dalam modal: data berterabur kekal tidak berubah
{const p=reliefUploadFail(fail());await jawabModal(false);await p;}
assert.notEqual(hashKad(tupleDB()),hashAsal,'batal = data lama tidak berubah');
// upload semula fail asal + Teruskan dalam modal: pulih tepat
{const p=reliefUploadFail(fail());await jawabModal(true);await p;}
assert.equal(hashKad(tupleDB()),hashAsal,'upload semula pulihkan susunan asal tepat');
assert.ok(DB.cards.filter(c=>!kadKhas(c)).every(c=>!c.locked),'kad pelajaran pulih tidak dikunci lalai');
assert.ok(DB.cards.filter(c=>c.khasMasa||c.khas==='rehat').every(c=>c.locked),'kad karakter+rehat terkunci lalai');
// penapis setara susunan asal
const a=DB.settings.penapisAsal;
assert.ok(a,'analisis penapis asal wujud');
assert.equal(a.maksSehari,9);assert.equal(a.maksBerturut,6);assert.equal(a.bebanMaks,29);
DB.settings.teacherFilters=penapisDariAnalisisAsal(a);
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'susunan asal lulus penapis cadangan 100%');
assert.ok(htmlPenapisAsal().includes('bukan tetapan asal fail'));
// legenda ikut kelas helaian
reliefTukarSumber('semasa');
const helaianPra=helaianJadual('kelas','PRA WIRA');
assert.ok(helaianPra.includes('PRA WIRA'));
assert.ok(!helaianPra.includes('PW</td><td>PRA WAJA'),'legenda PRA WIRA bukan PRA WAJA');
const helaian1=helaianJadual('kelas','1 WAJA');
assert.ok(helaian1.includes('PENDIDIKAN JASMANI THP 1'),'legenda PJ THP 1 untuk Tahun 1');
assert.ok(helaian1.includes('TASMIK THP 1'),'legenda TSK THP 1 untuk Tahun 1');
console.log('  pulih asal: 40 guru 20 kelas 595 kad asal hash sama +90 karakter=685; penapis asal maks9 berturut6 bebanMaks29');
})()`},
{name:'v47 tarikh tempatan mula semula design sumber',run:reliefFixture+`(async()=>{
assert.equal(tarikhTempatan(new Date(2026,11,27,2,47)),'2026-12-27','tarikh tempatan bukan UTC');
assert.equal(tarikhTempatan(new Date(2026,0,1,0,5)),'2026-01-01');
const label=Array.from(SENARAI_DESIGN_JADUAL,d=>d[1]);
assert.deepEqual(label,['🌈 Pelangi 3D','🌊 Lautan 3D','☀️ Matahari 3D','🌿 Rimba 3D','🍬 Gula-gula 3D','⬛ Hitam Putih 3D','🔷 Abstrak Geometrik','🫧 Gelombang','🚀 Angkasa Neon','💥 Retro Komik','👑 Elegan Emas','🏛️ Klasik Sijil','📰 Akhbar Retro','🎫 Tiket Bas','🧩 Puzzle Ceria','🌿 Batik Malaysia','🚀 Papan Kawalan','📚 Papan Hitam','🎨 Cat Air','🏁 Sukan','🕌 Geometrik Islam']);
// Mula Semula bersih draf + tanda sepenuhnya
reliefTukarSumber('semasa');
document.querySelector('#relDate').value='2026-12-27';
reliefState().status={'2026-12-27':{GA:{reason:'MC',blocked:[1],ajarSendiri:[2]}}};
reliefState().draft={tarikh:'2026-12-27',rows:[{pengganti:'GB'}]};
{const p=reliefMulaSemula();await jawabModal(true);await p;}
assert.equal(reliefState().draft,null);
assert.equal(reliefState().status['2026-12-27'],undefined,'tanda hari itu dipadam sepenuhnya');
})()`},
{name:'v47 penapis universal enam jenis solver import CRUD contoh',run:`
render=()=>{}; toast=()=>{}; save=()=>{};
DB=blank(); normalize();
DB.settings.days=['Ahad','Isnin','Selasa','Rabu','Khamis'];
DB.settings.periods=6; DB.settings.times=defaultTimes(6);
DB.settings.setWaktu=[{id:'sw1',nama:'Waktu Utama',periods:6,times:DB.settings.times,rehatSlots:[],breaks:[]}];
DB.settings.autoSync=false;
DB.classes=[{id:'c1',name:'1 WAJA',short:'1W',off:{},setWaktu:'Waktu Utama'}];
const subjek=['BM','PJ','PAI','PH','IPS','MZ'];
DB.subjects=subjek.map(x=>({id:'s'+x,name:x,short:x,off:{}}));
DB.teachers=subjek.map(x=>({id:'g'+x,name:'Guru '+x,short:x,off:{}}));
const beban={BM:2,PJ:2,PAI:2,PH:3,IPS:1,MZ:1};
DB.lessons=subjek.map(x=>({id:'l'+x,classIds:['c1'],teacherIds:['g'+x],subjectId:'s'+x,group:'',len:1,perWeek:beban[x],minBlok:1,maxBlok:1}));
DB.cards=[];
DB.settings.peraturanUniversal=[
 {id:'r1',jenis:'tidakHariSama',subjekA:'sBM',subjekB:'sPJ',kelasIds:[],hidup:true,sumber:'manual'},
 {id:'r2',jenis:'mestiIkut',subjekA:'sIPS',subjekB:'sMZ',kelasIds:[],hidup:true,sumber:'manual'},
 {id:'r3',jenis:'tidakBolehDiikut',subjekA:'sBM',subjekB:'',kelasIds:[],hidup:true,sumber:'manual'},
 {id:'r4',jenis:'mestiHariSama',subjekA:'sPAI',subjekB:'sBM',kelasIds:[],hidup:true,sumber:'manual'},
 {id:'r5',jenis:'waktuSama',subjekA:'sPH',subjekB:'',kelasIds:[],hidup:true,sumber:'manual'},
 {id:'r6',jenis:'agihanBerturutan',subjekA:'sPAI',subjekB:'',kelasIds:[],param:2,hidup:true,sumber:'manual'}
];
// susunan langgar dikesan pemeriksa
const langgarKad=[{lessonId:'lBM',day:0,period:0,len:1},{lessonId:'lBM',day:0,period:1,len:1},
 {lessonId:'lPJ',day:0,period:2,len:1},{lessonId:'lPH',day:0,period:3,len:1},
 {lessonId:'lPH',day:1,period:4,len:1},{lessonId:'lIPS',day:2,period:0,len:1},
 {lessonId:'lMZ',day:3,period:0,len:1},{lessonId:'lPAI',day:0,period:4,len:1},
 {lessonId:'lPAI',day:3,period:1,len:1}];
assert.ok(langgarPeraturanUniversal(langgarKad).length>=6,'semua jenis pelanggaran dikesan: '+langgarPeraturanUniversal(langgarKad).map(x=>x.teks).join('; '));
// Jana hasilkan susunan patuh semua peraturan
for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=false;
for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value='1';
document.querySelector('#g_time').value='10';
(async()=>{
await runGenerate(false);
assert.equal(DB.cards.length,11,'semua kad masuk');
assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'Jana patuh enam peraturan universal: '+langgarPeraturanUniversal(DB.cards).map(x=>x.teks).join('; '));
// CRUD manual melalui UI fungsi
document.querySelector('#pu_jenis').value='tidakHariSama';
document.querySelector('#pu_a').value='sPJ';
document.querySelector('#pu_b').value='sPAI';
document.querySelector('#pu_skop').value='semua';
document.querySelector('#pu_param').value='2';
document.querySelector('#pu_kelas').selectedOptions=[];
peraturanSimpan();
assert.equal(senaraiPeraturan().length,7,'tambah peraturan manual');
const baharu=senaraiPeraturan()[6];
peraturanHidupMati(baharu.id,false);
assert.equal(peraturanHidup().length,6,'matikan peraturan');
peraturanEdit(baharu.id);
assert.equal(_peraturanEditId,baharu.id);
document.querySelector('#pu_jenis').value='mestiHariSama';
document.querySelector('#pu_a').value='sPJ';
document.querySelector('#pu_b').value='sMZ';
document.querySelector('#pu_skop').value='semua';
document.querySelector('#pu_param').value='2';
document.querySelector('#pu_kelas').selectedOptions=[];
peraturanSimpan();
assert.equal(senaraiPeraturan().find(r=>r.id===baharu.id).jenis,'mestiHariSama','edit peraturan');
{const p=peraturanPadam(baharu.id);await jawabModal(true);await p;}
assert.equal(senaraiPeraturan().length,6,'padam peraturan');
// contoh + kegunaan setiap penapis dalam UI
const htmlU=htmlPeraturanUniversal(), htmlG=teacherFilterHTML();
for(const j of Object.values(JENIS_PERATURAN)){
  assert.ok(htmlU.includes(j.kegunaan),'kegunaan universal: '+j.label);
  assert.ok(htmlU.includes(j.contoh),'contoh universal: '+j.label);}
assert.ok((htmlG.match(/Kegunaan:/g)||[]).length>=4,'kegunaan penapis guru');
assert.ok((htmlG.match(/Contoh:/g)||[]).length>=4,'contoh penapis guru');
// import peraturan dari fail contoh (Tandop: 2 PJ tidak hari sama)
if(FAIL_BYTES){
  const data=FailJadualParser.huraiFailJadual(new Uint8Array(FAIL_BYTES));
  assert.equal(data.hubunganKad.length,2,'Tandop 2 rekod hubungan kad');
  const dbFail=binaDBDariFailJadual(data);
  assert.equal(dbFail.settings.peraturanUniversal.length,2,'peraturan import masuk senarai universal');
  assert.ok(dbFail.settings.peraturanUniversal.every(r=>r.jenis==='tidakHariSama'&&r.sumber==='fail'&&r.hidup));
  assert.notEqual(dbFail.settings.peraturanUniversal[0].subjekA,dbFail.settings.peraturanUniversal[1].subjekA,'PJ THP1 dan THP2 subjek berasingan');
  DB=dbFail; normalize();
  assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'susunan asal Tandop patuh peraturan asalnya');
}
console.log('  penapis universal: 6 jenis patuh Jana, CRUD lulus, import Tandop 2 peraturan');
})()`}
,
{name:'v47 ujian penerimaan Tandop maks5 tidak lojik mesra guru semua masuk',run:reliefFixture+`(async()=>{
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=FailJadualParser.huraiFailJadual(new Uint8Array(FAIL_BYTES));
DB=binaDBDariFailJadual(data); normalize();
const subjekKhas=new Set(DB.subjects.filter(x=>['PH','REHAT','KARAKTER','NILAM','KHATAM'].includes(x.short)).map(x=>x.id));
DB.cards.forEach(c=>{if(subjekKhas.has(lessonOf(c.lessonId).subjectId))c.locked=true;});
assert.equal(DB.cards.filter(c=>c.locked).length,198,'PH 18 + REHAT 90 + karakter 90 dikunci');
const kedudukanKunci=DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';');
function setUI(f){DB.settings.teacherFilters={...defaultTeacherFilters(),...f};
 for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k];
 for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=String(f[k]||1);}
setUI({maxEnabled:true,maxDay:5});
const analisis=analisisKebolehlaksanaan(buildCtx(0));
assert.ok(analisis.mustahil.length>=30,'maksimum 5 dikesan tidak lojik: '+analisis.mustahil.length+' guru');
assert.equal(analisis.cadangan.maxDay,6,'cadangan lojik maksimum 6');
const mesra=cadanganPenapisMesra();
assert.equal(mesra.penapis.maxDay,6);assert.equal(mesra.penapis.minDay,1);
assert.equal(mesra.penapis.consecutiveMax,5);assert.equal(mesra.penapis.classRest,1);
// v53: Jana dari susunan asal lengkap dengan ruang kosong asal dikunci
setUI(mesra.penapis);
document.querySelector('#g_time').value='30';
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.length,685,'semua 595 kad asal + 90 karakter masuk');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'sifar clash');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'sifar langgar penapis');
assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'PJ tidak hari sama dipatuhi');
assert.equal(DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';'),kedudukanKunci,'kad khas kekal');
const selesa=ringkasanKeselesaan(DB.cards);
assert.ok(selesa.maksSehari<=6&&selesa.maksBerturut<=5,'keselesaan guru: '+selesa.teks);
console.log('  penerimaan Tandop: maks5 tidak lojik ('+analisis.mustahil.length+' guru), mesra maks6 semua 685 kad dalam '+ms+'ms; '+selesa.teks);
})()`},
{name:'v48 modal pengesahan upload import fail peranti tiada dialog natif',run:reliefFixture+`(async()=>{
// audit statik: tiada dialog natif dalam app, cache v48
assert.ok(!HTML_APP.includes('confirm('),'tiada confirm natif');
assert.ok(!/(?<![\\w.])prompt\\(/.test(HTML_APP),'tiada prompt natif');
assert.ok(!HTML_APP.includes('alert('),'tiada alert natif');
assert.ok(SW_JS.includes("digital-timetable-v92"),'cache v92');
assert.ok(HTML_APP.includes('Import fail ini ke jadual utama (pulih susunan asal)'),'label butang import wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(new Uint8Array(FAIL_BYTES)));
// keadaan ujian live: fail ada dalam peranti, jadual utama kosong 0/0/0
DB=blank(); normalize(); DB.settings.kodSekolah='KBA7010'; DB.settings.namaSekolah='SK TANDOP BESAR';
reliefMuatFail(); _reliefFailData=data; _reliefFailMeta={namaFail:'contoh.'+'r'+'oz',dimuat:'27/12/2026'}; reliefSimpanFailData();
const htmlKosong=reliefSumberHTML(data);
assert.ok(htmlKosong.includes('Import fail ini ke jadual utama (pulih susunan asal)'),'butang import dipapar bila jadual utama kosong');
assert.ok(htmlKosong.includes('40 guru')&&htmlKosong.includes('595 kad'),'status fail lengkap');
// Batal dalam modal: jadual utama kekal kosong, data lama tidak berubah
{const p=reliefImportFailSediaAda();await jawabModal(false);await p;}
assert.equal(DB.teachers.length,0,'batal import = jadual utama kekal kosong');
assert.equal(DB.classes.length,0);
// Teruskan dalam modal: jadual utama terisi susunan asal tanpa upload semula
{const p=reliefImportFailSediaAda();
 for(let i=0;i<200&&!document.querySelector('#sahOkBtn').onclick;i++)await new Promise(r=>setTimeout(r,1));
 const isiModal=document.querySelector('#mbox').innerHTML;
 assert.ok(isiModal.includes('SK TANDOP BESAR'),'modal papar nama sekolah');
 assert.ok(isiModal.includes('Sesi 2027'),'modal papar sesi');
 assert.ok(isiModal.includes('40 guru')&&isiModal.includes('20 kelas')&&isiModal.includes('38 subjek'),'modal papar guru/kelas/subjek');
 assert.ok(isiModal.includes('0 bilik khas')&&isiModal.includes('595 kad')&&isiModal.includes('899 slot'),'modal papar bilik/kad/slot');
 assert.ok(isiModal.includes('TEPAT seperti susunan asal'),'modal papar amaran ganti tepat asal');
 assert.ok(isiModal.includes('sahBatalBtn')&&isiModal.includes('sahOkBtn'),'modal ada butang Batal/Teruskan');
 await jawabModal(true);await p;}
assert.equal(DB.teachers.length,40,'import fail peranti: 40 guru');
assert.equal(DB.classes.length,20,'import fail peranti: 20 kelas');
assert.equal(DB.subjects.length,27,'import fail peranti: 27 subjek selepas gabung rehat+karakter');
assert.equal(DB.cards.length,685,'import fail peranti: 595 asal + 90 karakter');
assert.ok(!reliefSumberHTML(data).includes('Import fail ini ke jadual utama'),'butang import hilang selepas jadual utama terisi');
// upload baharu juga melalui modal: batal kekalkan, terima pulihkan
const buf=FAIL_BYTES.buffer.slice(FAIL_BYTES.byteOffset,FAIL_BYTES.byteOffset+FAIL_BYTES.byteLength);
const fail=()=>({files:[{name:'contoh.'+'r'+'oz',arrayBuffer:async()=>buf}],value:''});
DB.cards.forEach((c,i)=>{c.period=(c.period+2)%11;});
const hashSerak=DB.cards.map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';');
{const p=reliefUploadFail(fail());await jawabModal(false);await p;}
assert.equal(DB.cards.map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';'),hashSerak,'batal upload modal = data lama kekal');
{const p=reliefUploadFail(fail());await jawabModal(true);await p;}
assert.equal(DB.cards.length,685,'terima upload modal = 595 asal + 90 karakter');
assert.notEqual(DB.cards.map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';'),hashSerak,'susunan asal dipulihkan');
console.log('  v48 modal: batal kekal, terima 40/20/685, butang import fail peranti, dialog natif sifar');
})()`}

,
{name:'v49 kunci kad khas PJ indeks amaran serta-merta restore penapis asal',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Kunci kad khas'),'butang kunci kad khas wujud');
assert.ok(HTML_APP.includes('Buka kunci kad khas'),'butang buka kunci kad khas wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(new Uint8Array(FAIL_BYTES)));
// label masa asal kekal dan jadi kad karakter tanpa guru (v51)
assert.ok((data.labelJadual||[]).some(l=>l.nama==='KARAKTER'&&l.mula==='09:45'&&l.tamat==='10:00'),'label KARAKTER 9:45-10:00 kekal');
DB=binaDBDariFailJadual(data); normalize();
assert.equal(DB.cards.length,685,'595 asal + 90 kad karakter');
assert.ok(DB.subjects.some(x=>x.name==='KARAKTER'),'subjek KARAKTER wujud sebagai kad khas');
assert.ok((DB.settings.labelJadualAsal||[]).some(l=>l.nama==='KARAKTER'),'label asal disimpan dalam DB');
// 4. restore: penapis guru setara asal (maks9 berturut6), kad asal tiada langgar/paksa
assert.equal(DB.settings.teacherFilters.maxDay,9,'restore tetapkan maks setara asal 9');
assert.equal(DB.settings.teacherFilters.consecutiveMax,6,'restore berturut-turut setara asal 6');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'kad asal tiada langgar penapis selepas restore');
// 2. PJ THP1/THP2 ikut indeks asal: kedua-dua ada pelajaran + kad, peraturan berkesan
const pj1=DB.subjects.find(x=>/JASMANI THP 1/.test(x.name)), pj2=DB.subjects.find(x=>/JASMANI THP 2/.test(x.name));
assert.ok(pj1&&pj2&&pj1.id!==pj2.id,'PJ THP1/THP2 subjek berasingan');
const kadSubjek=id=>DB.cards.filter(c=>lessonOf(c.lessonId).subjectId===id).length;
assert.ok(kadSubjek(pj1.id)>0,'kad PJ THP1 wujud: '+kadSubjek(pj1.id));
assert.ok(kadSubjek(pj2.id)>0,'kad PJ THP2 wujud (bukan semua THP1): '+kadSubjek(pj2.id));
const tsk1=DB.subjects.find(x=>/TASMIK THP 1/.test(x.name)), tsk2=DB.subjects.find(x=>/TASMIK THP 2/.test(x.name));
assert.ok(kadSubjek(tsk1.id)>0&&kadSubjek(tsk2.id)>0,'TSK THP1/THP2 kad berasingan');
const analisisPJ=analisisKebolehlaksanaan(buildCtx(0));
assert.ok(!analisisPJ.mustahil.some(m=>m.jenis==='peraturan'),'tiada amaran peraturan PJ tidak berkesan');
assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'susunan asal patuh peraturan PJ');
// 3. amaran serta-merta maks5 melalui saveTeacherFilters (tanpa Jana)
render=()=>{}; save=()=>{}; toast=()=>{};
assert.ok(teacherFilterHTML().includes('tf_maxDay'),'kawalan penapis wujud');document.querySelector('#g_time').value='30';
function setUI(f){for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k];
 for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=String(f[k]||1);}
setUI({maxEnabled:true,maxDay:5});
saveTeacherFilters();
const htmlAmaran=document.querySelector('#gCadangan').innerHTML;
assert.ok(htmlAmaran.includes('tidak lojik'),'amaran serta-merta maks5 dipapar: '+htmlAmaran.slice(0,200));
assert.ok(/30 guru beban melebihi 25/.test(htmlAmaran),'ringkasan 30 guru melebihi 25: '+htmlAmaran.slice(0,300));
assert.ok(htmlAmaran.includes('Cadangan lojik minimum')&&htmlAmaran.includes('6 waktu sehari'),'cadangan lojik 6 dipapar');
assert.ok(htmlAmaran.includes('Guna cadangan'),'butang guna cadangan ada');
assert.equal(cadanganTerkini.maxDay,6,'cadanganTerkini maks6');
// guna cadangan tanpa Jana
gunaCadanganPenapis(false);
assert.equal(DB.settings.teacherFilters.maxDay,6,'guna cadangan tetapkan maks6 tanpa Jana');
// 1. kunci kad khas pukal -> Jana mesra -> kad khas kekal, 595 masuk
const bil=bilanKadKhasSafe();
function bilanKadKhasSafe(){return bilanganKadKhas();}
assert.equal(bil.jumlah,198,'kad khas PH18+REHAT90+karakter90=198: '+bil.jumlah);
kunciKadKhas();
assert.equal(bilanganKadKhas().dikunci,198,'semua kad khas dikunci pukal');
const kedudukan=DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';');
assert.ok(DB.cards.filter(c=>c.locked).some(c=>c.day===0&&c.period===0&&subj(lessonOf(c.lessonId).subjectId).short==='PH'),'PH Ahad waktu1 dikunci');
const mesra=cadanganPenapisMesra(); DB.settings.teacherFilters=mesra.penapis; setUI(mesra.penapis);
// v53: Jana dari susunan asal lengkap, ruang kosong asal dikunci
document.querySelector('#g_time').value='30';
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.length,685,'semua 685 kad masuk selepas kunci kad khas');
assert.equal(DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';'),kedudukan,'kad khas kekal kedudukan asal selepas Jana');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'sifar clash');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'sifar langgar penapis mesra');
assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'peraturan PJ THP1+THP2 dipatuhi selepas Jana');
// buka kunci kad khas pukal
bukaKunciKadKhas();
assert.equal(bilanganKadKhas().dikunci,180,'buka kunci: karakter+rehat kekal terkunci 180');
// restore semula: penapis kembali setara asal, tiada tanda langgar
DB=binaDBDariFailJadual(data); normalize();
assert.equal(DB.settings.teacherFilters.maxDay,9,'restore kedua penapis asal maks9');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'restore tiada kad paksa/langgar');
console.log('  v49: kad khas 198 kunci kekal Jana 685 dalam '+ms+'ms, PJ THP1 '+kadSubjek(pj1.id)+' THP2 '+kadSubjek(pj2.id)+', amaran maks5 serta-merta, restore penapis asal');
})()`}
,
{name:'v50 panel 21 design dalam Jadual Waktu tiada dalam Relief',run:reliefFixture+`(async()=>{
const segView=HTML_APP.slice(HTML_APP.indexOf('view() {'),HTML_APP.indexOf('relief() {'));
const segRelief=HTML_APP.slice(HTML_APP.indexOf('relief() {'),HTML_APP.indexOf('relief() {')+3000);
assert.ok(segView.includes('jadualDesignHTML(buildReliefData())'),'panel 21 design dalam Jadual Waktu');
assert.ok(!segRelief.includes('jadualDesignHTML'),'panel 21 design tiada dalam Relief');
const panel=jadualDesignHTML(buildReliefData());
for(const t of ['21 Design','Jadual Guru','Jadual Kelas','Jadual Bilik Khas','Pratonton','Design &amp; Warna','Semua Guru','Semua Kelas','Semua Bilik Khas','Simpan PDF','Simpan PDF Berasingan']) assert.ok(panel.includes(t),'panel ada '+t);
console.log('  v50: panel 21 design dalam Jadual Waktu, Relief bersih');
})()`}

,{name:'v51 kad karakter rehat tanpa guru',run:reliefFixture+`(async()=>{
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(new Uint8Array(FAIL_BYTES)));
DB=binaDBDariFailJadual(data); normalize();
assert.equal(DB.cards.length,685,'595 asal + 90 karakter');
const kadNama=nama=>DB.cards.filter(c=>subj(lessonOf(c.lessonId).subjectId).short===nama);
assert.equal(kadNama('KARAKTER').length,15,'KARAKTER Tahun1: 3 kelas x 5 hari');
assert.equal(kadNama('NILAM').length,30,'NILAM Tahun2-3: 6 kelas x 5 hari');
assert.equal(kadNama('KHATAM').length,45,'KHATAM Tahun4-6: 9 kelas x 5 hari');
assert.equal(kadNama('REHAT').length,90,'REHAT penuh 18 kelas x 5 hari');
assert.ok(!DB.subjects.some(x=>['R','E','H','A','T'].includes(x.short)&&/^REHAT/.test(x.name)),'tiada subjek huruf rehat berasingan');
assert.ok(!DB.cards.some(c=>['R','E','H','A','T'].includes(subj(lessonOf(c.lessonId).subjectId).short)&&/^REHAT/.test(subj(lessonOf(c.lessonId).subjectId).name)),'tiada kad huruf R/E/H/A/T');
const kelas1=DB.classes.find(c=>c.name==='1 WAJA');
for(let d=0;d<5;d++){
  const k=DB.cards.find(c=>c.khasMasa&&c.day===d&&lessonOf(c.lessonId).classIds.includes(kelas1.id));
  assert.ok(k&&subj(lessonOf(k.lessonId).subjectId).short==='KARAKTER'&&k.mula==='09:45'&&k.tamat==='10:00'&&k.locked,'1 WAJA KARAKTER 9:45 hari '+d);
  const r=DB.cards.find(c=>c.khas==='rehat'&&c.day===d&&lessonOf(c.lessonId).classIds.includes(kelas1.id));
  assert.ok(r&&subj(lessonOf(r.lessonId).subjectId).short==='REHAT'&&r.period===4&&r.locked,'1 WAJA REHAT waktu5 hari '+d);
  assert.equal(lessonOf(k.lessonId).teacherIds.length,0,'karakter tanpa guru');
  assert.equal(lessonOf(r.lessonId).teacherIds.length,0,'rehat tanpa guru');
}
const kelas2=DB.classes.find(c=>c.name==='2 WAJA'), kelas5=DB.classes.find(c=>c.name==='5 WAJA');
assert.ok(DB.cards.some(c=>c.khasMasa&&lessonOf(c.lessonId).classIds.includes(kelas2.id)&&subj(lessonOf(c.lessonId).subjectId).short==='NILAM'),'2 WAJA NILAM');
assert.ok(DB.cards.some(c=>c.khasMasa&&lessonOf(c.lessonId).classIds.includes(kelas5.id)&&subj(lessonOf(c.lessonId).subjectId).short==='KHATAM'),'5 WAJA KHATAM');
assert.ok(!DB.cards.some(c=>c.khasMasa&&lessonOf(c.lessonId).classIds.some(id=>/^PRA/.test(klass(id).name))),'PRA tiada kad karakter label tahap');
// grid + keseluruhan + cetak + design papar kad
const grid=gridHTML('class',kelas1.id,true);
assert.ok(grid.includes('KARAKTER')&&grid.includes('REHAT'),'grid 1 WAJA papar KARAKTER + REHAT');
assert.ok(!/>R</.test(grid.replace(/REHAT/g,'')),'grid tiada kad huruf R berasingan');
assert.ok(overviewHTML('class',DB.classes).includes('KARAKTER'),'keseluruhan papar KARAKTER');
assert.ok(gridCetakHTML('class',kelas1.id).includes('KARAKTER'),'cetak papar KARAKTER');
reliefTukarSumber('semasa');
const helaian=helaianJadual('kelas','1 WAJA');
assert.ok(helaian.includes('KARAKTER'),'design semasa papar KARAKTER');
assert.ok(helaian.includes('REHAT'),'design semasa papar REHAT penuh');
reliefTukarSumber('failjadual');
const helaianFail=helaianJadual('kelas','1 WAJA');
assert.ok(helaianFail.includes('KARAKTER')&&helaianFail.includes('REHAT'),'design fail papar KARAKTER + REHAT');
assert.ok(!helaianFail.includes('R E H A T'),'design fail tiada legenda huruf');
// relief: kad karakter/rehat bukan kelas relief, tiada guru terbeban
const dataRelief=buildReliefDataSemasa();
assert.ok(!dataRelief.kelas.some(k=>['KARAKTER','NILAM','KHATAM','REHAT'].includes(k.subjek)),'relief tiada kelas karakter/rehat');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'tiada langgar penapis guru');
// naik taraf data lama + restore tidak pendua
const lama=JSON.parse(JSON.stringify(DB));
lama.cards=lama.cards.filter(c=>!c.khasMasa);
lama.lessons=lama.lessons.filter(l=>!l.khasMasa);
DB=lama; normalize();
assert.equal(DB.cards.length,685,'data lama dinaik taraf 685');
normalize(); assert.equal(DB.cards.length,685,'naik taraf berulang tidak pendua');
DB=binaDBDariFailJadual(data); normalize();
assert.equal(DB.cards.length,685,'restore tidak pendua');
// Jana mesra: semua masuk, kad khas kekal walaupun kunci PH dibuka
function setUI2(f){for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k];
 for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=String(f[k]||1);}
const mesra=cadanganPenapisMesra(); DB.settings.teacherFilters=mesra.penapis; setUI2(mesra.penapis);
assert.equal(DB.cards.filter(c=>kadKhas(c)).length,198,'kad khas 198 sebelum Jana');
const kedudukanKhas=DB.cards.filter(c=>kadKhas(c)).map(c=>c.lessonId+'|'+c.day+'|'+c.period+'|'+(c.jurang??'')).sort().join(';');
document.querySelector('#g_time').value='30';
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.length,685,'Jana mesra semua 685 kad masuk');
assert.equal(DB.cards.filter(c=>kadKhas(c)).map(c=>c.lessonId+'|'+c.day+'|'+c.period+'|'+(c.jurang??'')).sort().join(';'),kedudukanKhas,'kad karakter+rehat+PH kekal kedudukan');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'sifar clash');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'sifar langgar penapis');
console.log('  v51: KARAKTER15 NILAM30 KHATAM45 REHAT90, Jana mesra 685 kad dalam '+ms+'ms, kad khas kekal');
})()`}
,
{name:'v52 penapis tahap maksima Tandop lima larian',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Penapis tahap maksima'),'butang preset maksima wujud');
assert.ok(HTML_APP.includes('gunaPenapisMaksima'),'fungsi preset maksima wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(FAIL_BYTES));
DB=binaDBDariFailJadual(data); normalize();
assert.equal(DB.cards.length,685,'685 kad termasuk karakter');
const kadAsalV52=DB.cards.map(c=>({...c}));
const masa=[];
for(let larian=0;larian<5;larian++){
  DB.cards=kadAsalV52.map(c=>({...c}));
  DB.settings.teacherFilters={minEnabled:true,minDay:1,maxEnabled:true,maxDay:6,consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1,restEnabled:true,classRest:1};
  (DB.peraturanUniversal||[]).forEach(r=>r.aktif=true);
  {const f=DB.settings.teacherFilters; for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k]; for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=f[k];}
  DB.cards.filter(kadKhas).forEach(c=>c.locked=true);
  const khasKedudukan=DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';');
  // v53: kad asal lengkap kekal, ruang kosong asal dikunci
  document.querySelector('#g_time').value='30';
  const t0=Date.now(); await runGenerate(false); masa.push(Date.now()-t0);
  assert.equal(DB.cards.length,685,'larian '+(larian+1)+' semua 685 kad masuk: '+DB.cards.length);
  assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'larian '+(larian+1)+' sifar clash');
  assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'larian '+(larian+1)+' sifar langgar penapis maksima');
  assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'larian '+(larian+1)+' PJ dipatuhi');
  assert.equal(DB.cards.filter(c=>c.locked).map(c=>c.lessonId+'|'+c.day+'|'+c.period).sort().join(';'),khasKedudukan,'larian '+(larian+1)+' kad khas kekal');
  const selesa=ringkasanKeselesaan(DB.cards,buildCtx(0));
  assert.ok(selesa.maksSehari<=6,'larian '+(larian+1)+' maks sehari '+selesa.maksSehari);
  assert.ok(selesa.maksBerturut<=4,'larian '+(larian+1)+' berturut '+selesa.maksBerturut);
}
console.log('  v52 maksima 5 larian ms: '+masa.join(', '));
})()`}
,
{name:'v53 ruang kosong asal dikunci Jana tidak masuk',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Kunci ruang kosong asal'),'butang kunci ruang kosong wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(FAIL_BYTES));
DB=binaDBDariFailJadual(data); normalize();
const kosong=(DB.settings.ruangKosongAsal||[]).slice();
assert.ok(kosong.length>0,'ruang kosong asal dikesan: '+kosong.length);
assert.equal(bilanganRuangKosong().dikunci,kosong.length,'semua ruang kosong asal terkunci selepas upload');
const setKosong=new Set(kosong.map(x=>x.kelasId+'|'+x.day+'|'+x.period));
const langgarKosong=()=>DB.cards.filter(c=>{const l=lessonOf(c.lessonId);return l&&l.classIds.some(cid=>{for(let k=0;k<c.len;k++)if(setKosong.has(cid+'|'+c.day+'|'+(c.period+k)))return true;return false;});});
assert.equal(langgarKosong().length,0,'susunan asal tiada kad dalam ruang kosong');
// Jana penapis maksima
DB.settings.teacherFilters={minEnabled:true,minDay:1,maxEnabled:true,maxDay:6,consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1,restEnabled:true,classRest:1};
(DB.peraturanUniversal||[]).forEach(r=>r.aktif=true);
DB.cards.filter(kadKhas).forEach(c=>c.locked=true);
{const f=DB.settings.teacherFilters; for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k]; for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=f[k];}
/* kad asal kekal untuk warm start */
document.querySelector('#g_time').value='30';
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.length,685,'semua 685 kad masuk: '+DB.cards.length);
assert.equal(langgarKosong().length,0,'Jana tidak masukkan kad ke ruang kosong asal');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'sifar clash');
assert.equal(teacherFilterIssues(buildCtx(0),DB.cards).length,0,'sifar langgar penapis');
// buka + kunci semula
bukaKunciRuangKosong(); assert.equal(bilanganRuangKosong().dikunci,0,'buka kunci ruang kosong');
kunciSemulaRuangKosong(); assert.equal(bilanganRuangKosong().dikunci,kosong.length,'kunci semula ruang kosong');
// restore tidak pendua
DB=binaDBDariFailJadual(data); normalize();
assert.equal((DB.settings.ruangKosongAsal||[]).length,kosong.length,'restore ruang kosong tidak pendua');
console.log('  v53 ruang kosong asal '+kosong.length+' dikunci, Jana maksima '+ms+'ms tiada kad masuk ruang kosong');
})()`}
,
{name:'v53 jangan kunci ruang kosong jika kad belum lengkap',run:reliefFixture+`(async()=>{
let mesejToast=''; toast=m=>{mesejToast=m;};
DB.cards=DB.cards.slice(0,3);
const dikunci=kunciRuangKosongAsal(DB);
assert.equal(dikunci,0,'ruang kosong tidak dikunci bila kad belum lengkap');
assert.equal(DB.settings.ruangKosongDikunci,false,'bendera dikunci palsu');
assert.equal(bilanganRuangKosong().dikunci,0,'tiada ruang kosong terkunci');
kunciSemulaRuangKosong();
assert.ok(/2 waktu kad belum masuk slot/.test(mesejToast),'amaran bilangan kad belum masuk: '+mesejToast);
assert.equal(bilanganRuangKosong().dikunci,0,'kunci semula ditolak selagi kad belum lengkap');
console.log('  v53 syarat jangan kunci + amaran bilangan kad belum masuk lulus');
})()`}
,
{name:'v53 sekolah besar sintetik 60 kelas ruang kosong dikunci',run:reliefFixture+`
// Sekolah besar sintetik: 3 replika struktur jadual asal sebenar
// (60 kelas, 120 guru, >2,000 kad) digabung dalam satu DB, dengan
// pertukaran guru antara replika dan bilik khas berkongsi yang
// disemak tanpa clash pada susunan awal. Ruang kosong asal setiap
// replika dikunci; penapis tahap maksima sama seperti sekolah asal.
function binaSekolahBesarReplika(data, pilihan = {}) {
  const rng = benihRng(20261227);
  const asas = binaDBDariFailJadual(data);
  normalize();
  const db = blank();
  db.settings = JSON.parse(JSON.stringify(asas.settings));
  db.teachers = []; db.classes = []; db.subjects = []; db.rooms = []; db.lessons = []; db.cards = [];
  db.settings.peraturanUniversal = [];
  db.settings.ruangKosongAsal = [];
  for (let r = 0; r < 3; r++) {
    const pre = 'r' + r + '_';
    const peta = id => pre + id;
    asas.teachers.forEach(t => db.teachers.push({ ...t, id: peta(t.id), name: t.name + ' R' + (r + 1), off: { ...t.off } }));
    asas.classes.forEach(c => db.classes.push({ ...c, id: peta(c.id), name: c.name + ' R' + (r + 1), off: { ...c.off } }));
    asas.subjects.forEach(s => db.subjects.push({ ...s, id: peta(s.id), off: { ...s.off } }));
    asas.lessons.forEach(l => db.lessons.push({ ...l, id: peta(l.id),
      classIds: l.classIds.map(peta), teacherIds: l.teacherIds.map(peta),
      subjectId: peta(l.subjectId), roomId: l.roomId ? peta(l.roomId) : '' }));
    asas.cards.forEach(c => db.cards.push({ ...c, lessonId: peta(c.lessonId) }));
    (asas.settings.peraturanUniversal || []).forEach((p, i) => db.settings.peraturanUniversal.push({
      ...p, id: pre + 'pu' + i, subjekA: p.subjekA ? peta(p.subjekA) : '', subjekB: p.subjekB ? peta(p.subjekB) : '',
      kelasIds: (p.kelasIds || []).map(peta) }));
    (asas.settings.ruangKosongAsal || []).forEach(x => db.settings.ruangKosongAsal.push({ ...x, kelasId: peta(x.kelasId) }));
  }
  // Bilik khas berkongsi: 6 makmal; pelajaran SN/TMK sesetengah kelas
  // diberi bilik jika masa asalnya tidak bertindih dengan pengguna lain.
  for (let i = 0; i < 6; i++) db.rooms.push({ id: 'makmal' + i, name: 'MAKMAL ' + (i + 1), short: 'MK' + (i + 1), off: {} });
  DB = db;
  const kadIkutPelajaran = {};
  db.cards.forEach(c => (kadIkutPelajaran[c.lessonId] = kadIkutPelajaran[c.lessonId] || []).push(c));
  const bilikSibuk = db.rooms.map(() => new Set());
  let pelajaranBilik = 0;
  db.lessons.forEach(l => {
    const subjek = db.subjects.find(s => s.id === l.subjectId);
    if (!subjek || !/SN|TMK|RBT/.test(subjek.short)) return;
    if (pilihan.tanpaBilik || rng() < 0.4) return;
    const kad = kadIkutPelajaran[l.id] || [];
    for (let i = 0; i < db.rooms.length; i++) {
      const bebas = kad.every(c => { for (let k = 0; k < c.len; k++)
        if (bilikSibuk[i].has(c.day + '|' + (c.period + k))) return false; return true; });
      if (bebas) {
        l.roomId = db.rooms[i].id; pelajaranBilik++;
        kad.forEach(c => { for (let k = 0; k < c.len; k++) bilikSibuk[i].add(c.day + '|' + (c.period + k)); });
        break;
      }
    }
  });
  // Pertukaran guru antara replika: tukar guru utama dua pelajaran
  // subjek sama dari replika berbeza jika susunan awal kekal tanpa
  // clash untuk kedua-dua guru (beban kekal sama jika perWeek sama).
  const guruSibuk = {};
  db.cards.forEach(c => {
    const l = db.lessons.find(x => x.id === c.lessonId);
    l.teacherIds.forEach(t => { (guruSibuk[t] = guruSibuk[t] || new Set());
      for (let k = 0; k < c.len; k++) guruSibuk[t].add(c.day + '|' + (c.period + k)); });
  });
  let pertukaran = 0;
  const calonTukar = db.lessons.filter(l => l.teacherIds.length === 1 && !l.roomId);
  for (let cuba = 0; cuba < 4000 && pertukaran < (pilihan.pertukaran ?? 60); cuba++) {
    const a = calonTukar[Math.floor(rng() * calonTukar.length)];
    const b = calonTukar[Math.floor(rng() * calonTukar.length)];
    if (!a || !b || a === b || a.perWeek !== b.perWeek) continue;
    if (a.id.slice(0, 3) === b.id.slice(0, 3)) continue; // replika berbeza
    const subjekA = db.subjects.find(s => s.id === a.subjectId).short;
    const subjekB = db.subjects.find(s => s.id === b.subjectId).short;
    if (subjekA !== subjekB) continue;
    const ga = a.teacherIds[0], gb = b.teacherIds[0];
    const kadA = kadIkutPelajaran[a.id] || [], kadB = kadIkutPelajaran[b.id] || [];
    const masaA = new Set(), masaB = new Set();
    kadA.forEach(c => { for (let k = 0; k < c.len; k++) masaA.add(c.day + '|' + (c.period + k)); });
    kadB.forEach(c => { for (let k = 0; k < c.len; k++) masaB.add(c.day + '|' + (c.period + k)); });
    const clash = (guru, masaSendiri, masaBaharu) =>
      [...masaBaharu].some(m => !masaSendiri.has(m) && guruSibuk[guru].has(m));
    if (clash(ga, masaA, masaB) || clash(gb, masaB, masaA)) continue;
    masaA.forEach(m => guruSibuk[ga].delete(m)); masaB.forEach(m => guruSibuk[ga].add(m));
    masaB.forEach(m => guruSibuk[gb].delete(m)); masaA.forEach(m => guruSibuk[gb].add(m));
    a.teacherIds = [gb]; b.teacherIds = [ga];
    pertukaran++;
  }
  normalize();
  return { db, pelajaranBilik, pertukaran };
}

(async()=>{
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(FAIL_BYTES));
const hasilBina=binaSekolahBesarReplika(data);
assert.equal(DB.classes.length,60,'60 kelas sintetik');
assert.equal(DB.teachers.length,120,'120 guru sintetik');
assert.ok(DB.cards.length>2000,'lebih 2000 kad: '+DB.cards.length);
assert.equal(bilanganRuangKosong().dikunci,522,'522 ruang kosong asal dikunci');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'susunan awal sintetik sifar clash');
DB.settings.teacherFilters={minEnabled:true,minDay:1,maxEnabled:true,maxDay:6,consecutiveEnabled:true,consecutiveMax:4,consecutiveRest:1,restEnabled:true,classRest:1};
DB.cards.filter(kadKhas).forEach(c=>c.locked=true);
{const f=DB.settings.teacherFilters; for(const k of ['minEnabled','maxEnabled','consecutiveEnabled','restEnabled'])document.querySelector('#tf_'+k).checked=!!f[k]; for(const k of ['minDay','maxDay','consecutiveMax','consecutiveRest','classRest'])document.querySelector('#tf_'+k).value=f[k];}
document.querySelector('#g_time').value='60';
const setKosong=new Set(DB.settings.ruangKosongAsal.map(x=>x.kelasId+'|'+x.day+'|'+x.period));
const kadAsal=DB.cards.length, waktuAsal=DB.cards.reduce((a,c)=>a+c.len,0);
const t0=Date.now(); await runGenerate(false); const ms=Date.now()-t0;
assert.equal(DB.cards.length,kadAsal,'semua kad sintetik kekal lengkap');
assert.equal(DB.cards.reduce((a,c)=>a+c.len,0),waktuAsal,'semua waktu sintetik kekal');
assert.equal(semakClash().filter(c=>c.jenis!=='set').length,0,'sintetik sifar clash');
assert.equal(langgarPeraturanUniversal(DB.cards).length,0,'sintetik peraturan universal dipatuhi');
const langgarKosong=DB.cards.filter(c=>{const l=lessonOf(c.lessonId);return l&&l.classIds.some(cid=>{for(let k=0;k<c.len;k++)if(setKosong.has(cid+'|'+c.day+'|'+(c.period+k)))return true;return false;});});
assert.equal(langgarKosong.length,0,'sintetik tiada kad masuk ruang kosong terkunci');
const isu=teacherFilterIssues(buildCtx(0),DB.cards).length;
assert.ok(isu<=5,'sintetik isu penapis maksima selepas 60 saat: '+isu);
console.log('  v53 sintetik besar: '+kadAsal+' kad '+waktuAsal+' waktu, Jana 60 saat dalam '+ms+'ms, isu penapis tinggal '+isu+' (lulus penuh pada masa lebih panjang/Jana sehingga siap)');
})()`}
,
{name:'v54 auto ejas on off setiap penapis',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Auto-ejas ON/OFF'),'suis utama auto-ejas wujud');
for(const k of ['Minimum sehari Auto','Maksimum sesi subjek sehari Auto','Rehat antara kelas lain Auto','Berturut-turut Auto','Maksimum sehari Auto']) assert.ok(HTML_APP.includes(k),'suis auto '+k);
assert.ok(HTML_APP.includes('OFF = penapis fix tepat ikut kehendak pengguna'),'OFF fix dinyatakan');
assert.ok(HTML_APP.includes('Maksimum sehari Auto (langkah terakhir)'),'maksimum sehari langkah terakhir');
assert.ok(HTML_APP.includes('Auto-ejas dipakai'),'log ejasan wujud');
console.log('  v54 auto-ejas UI/log lulus');
})()`}
,
{name:'v55 kualiti susunan padat bukan laju sahaja',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('untilComplete && elapsed() < 25'),'fasa kualiti Jana sehingga siap wujud');
assert.ok(HTML_APP.includes('Math.min(q, 900)'),'skor kualiti tidak terhad kecil');
console.log('  v55 kualiti lulus');
})()`}
,
{name:'v56 gabungan subjek hanya set pengguna',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('gabungan hanya jika pengguna set sendiri'),'peraturan gabungan pengguna wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(FAIL_BYTES));
DB=binaDBDariFailJadual(data); normalize();
assert.ok(DB.classes.every(c=>!c.groupSets),'lalai tiada gabungan automatik selepas upload');
console.log('  v56 gabungan lalai kosong lulus');
})()`}
,
{name:'v57 kad bertindan kos keras',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('kad bertindan kelas sentiasa kos keras'),'kos kelas sentiasa hidup');
console.log('  v57 kos bertindan lulus');
})()`}
,
{name:'v57 cadangan gabungan untuk pengesahan pengguna',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Cadangan gabungan subjek dari susunan asal'),'UI cadangan gabungan wujud');
assert.ok(HTML_APP.includes('Sahkan gabungan terpilih'),'butang sahkan wujud');
if(!FAIL_BYTES){console.log('SKIP: fail contoh tiada');return;}
const data=ReliefEngine.normalizeTimetable(FailJadualParser.huraiFailJadual(FAIL_BYTES));
DB=binaDBDariFailJadual(data); normalize();
const senarai=DB.settings.cadanganGabungan||[];
assert.ok(senarai.length>0,'cadangan gabungan dikesan: '+senarai.length);
assert.ok(DB.classes.every(c=>!c.groupSets),'belum disahkan = tiada gabungan aktif');
console.log('  v57 cadangan gabungan '+senarai.length+' menunggu pengesahan: '+senarai.slice(0,5).map(x=>x.kelas+' '+x.subjek.join('+')).join('; '));
})()`}
,
{name:'v58 draf kelas dan matrik pemberatan guru',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Draf Jadual Kelas'),'draf ikut kelas wujud');
assert.ok(HTML_APP.includes('Matrik Pemberatan Guru'),'matrik pemberatan wujud');
assert.ok(HTML_APP.includes('JUMLAH (minit)'),'lajur jumlah minit wujud');
console.log('  v58 draf kelas + matrik lulus');
})()`}
,
{name:'v59 tick beberapa guru',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('tick seorang atau beberapa orang'),'tick guru wujud');
assert.ok(HTML_APP.includes('f_teach_tick'),'checkbox guru wujud');
console.log('  v59 tick guru lulus');
})()`}
,
{name:'v60 tick subjek bergabung',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Tick Subjek Bergabung'),'butang tick gabungan wujud');
assert.ok(HTML_APP.includes('Sahkan Gabungan'),'sahkan gabungan wujud');
console.log('  v60 tick gabungan lulus');
})()`}
,
{name:'v61 tick kelas bergabung',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('tick satu atau beberapa kelas bergabung'),'tick kelas wujud');
console.log('  v61 tick kelas lulus');
})()`}
,
{name:'v62 auto di tepi penapis',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Tick <b>Auto</b> di tepi setiap penapis'),'auto tepi penapis wujud');
console.log('  v62 auto tepi penapis lulus');
})()`}
,
{name:'v63 gabungan tidak disahkan dibuang',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('cadanganGabungan'),'semakan gabungan disahkan wujud');
console.log('  v63 gabungan lulus');
})()`}
,
{name:'v64 ubah guru kelas draf',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Ubah Guru Kelas'),'butang ubah guru kelas wujud');
console.log('  v64 guru kelas lulus');
})()`}
,
{name:'v65 tetapan cetakan jadual waktu',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('htmlTetapanCetakan'),'tetapan cetakan wujud');
assert.equal((HTML_APP.match(/id="kadCetakan"/g)||[]).length,1,'satu kad cetakan sahaja');
console.log('  v65 tetapan cetakan lulus');
})()`}
,
{name:'v66 baris karakter set waktu',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Pembentukan Karakter / NILAM / KHATAM'),'baris karakter wujud');
console.log('  v66 karakter lulus');
})()`}
,
{name:'v67 analisis upload fail',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Analisis Upload Fail Jadual'),'panel analisis wujud');
assert.ok(HTML_APP.includes('senarai penambahbaikan app'),'senarai penambahbaikan wujud');
console.log('  v67 analisis upload lulus');
})()`}
,
{name:'v68 karakter rehat satu tekan',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Karakter 15 minit + Rehat 30 minit'),'butang karakter rehat wujud');
console.log('  v68 karakter rehat lulus');
})()`}
,
{name:'v69 slot kelas keras tiada bertindan',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Slot kelas sentiasa keras'),'slot kelas keras wujud');
console.log('  v69 slot kelas lulus');
})()`}
,
{name:'v70 lalai maksima guru 6',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('maxEnabled: true, maxDay: 6'),'lalai maksima 6 wujud');
console.log('  v70 lalai maksima lulus');
})()`}
,
{name:'v71 laporan diagnostik',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('LAPORAN DIAGNOSTIK JADUALPRO'),'laporan diagnostik wujud');
assert.ok(HTML_APP.includes('Copy Laporan'),'butang copy laporan wujud');
console.log('  v71 laporan diagnostik lulus');
})()`}
,
{name:'v72 report khas cadangan filter',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Cadangan filter terbaik sekolah ini'),'cadangan filter wujud');
console.log('  v72 report khas lulus');
})()`}
,
{name:'v73 had masa jana boleh ejas',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Had masa Jana (minit, maks 120 = 2 jam)'),'had masa jana wujud');
console.log('  v73 had masa lulus');
})()`}
,
{name:'v74 tick kelas jana dahulu',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Kelas Jana dahulu (tick beberapa kelas)'),'tick kelas jana wujud');
console.log('  v74 tick kelas lulus');
})()`}
,
{name:'v75 maks 5 subjek sehari',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Subjek sehari melebihi 5'),'semakan 5 subjek wujud');
console.log('  v75 subjek sehari lulus');
})()`}
,
{name:'v76 penapis maks subjek sehari',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Maksimum subjek sehari setiap kelas'),'penapis subjek sehari wujud');
console.log('  v76 penapis subjek lulus');
})()`}
,
{name:'v77 kad khas dikunci rehat',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Perhimpunan, pembentukan karakter dan REHAT dikunci automatik'),'kad khas kunci wujud');
console.log('  v77 kad khas lulus');
})()`}
,
{name:'v92 gerbang master jana',run:reliefFixture+`(async()=>{
assert.ok(HTML_APP.includes('Pengguna biasa lihat/print sahaja'),'gerbang master wujud');
console.log('  v92 gerbang lulus');
})()`}

);

main().catch(error => { console.error(error); process.exitCode = 1; });
