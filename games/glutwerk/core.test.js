// node --test games/glutwerk/
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const C=new Function(src+';return {N,SHAPES,fits,canPlaceAnywhere,place,solvable,deal,points,energy,level,tasks,progress,streak}')();
const empty=()=>Array(64).fill(0),shape=(w,h,n)=>C.SHAPES.findIndex(s=>s.w===w&&s.h===h&&s.cells.length===n);

test('Formen sind eindeutig und passen ins leere Feld',()=>{
  assert.equal(new Set(C.SHAPES.map(s=>JSON.stringify(s.cells))).size,C.SHAPES.length);
  C.SHAPES.forEach((_,i)=>assert.ok(C.canPlaceAnywhere(empty(),i)));
});
test('Rand und Belegung sperren',()=>{
  const s=shape(3,1,3),b=empty();
  assert.ok(!C.fits(b,s,6,0));assert.ok(!C.fits(b,s,-1,0));b[1]=1;assert.ok(!C.fits(b,s,0,0));
});
test('Reihe und Spalte gleichzeitig',()=>{
  const b=empty();for(let i=1;i<8;i++){b[i]=1;b[i*8]=1}
  const r=C.place(b,shape(1,1,1),0,0,2);
  assert.equal(r.lines,2);assert.equal(r.cleared.length,15);assert.ok(r.board.every(v=>!v));
});
test('solvable: volles Feld nein, Reihenräumen zählt',()=>{
  assert.ok(!C.solvable(Array(64).fill(1),[0]));
  const b=Array(64).fill(1);b[0]=0;for(let x=1;x<8;x++)b[x*8+x]=0;
  assert.ok(C.solvable(b,[shape(1,1,1)]));
});
test('faires Austeilen ist lösbar, Tagesfolge deterministisch',()=>{
  const b=Array(64).fill(0).map((_,i)=>i<40?1:0),r={s:7};
  for(let k=0;k<50;k++)assert.ok(C.solvable(b,C.deal(b,r,true).map(p=>p.s)));
  assert.deepEqual(C.deal(empty(),{s:5},false),C.deal(b,{s:5},false));
});
test('Punkte',()=>{
  assert.equal(C.points(4,0,0,false),4);assert.equal(C.points(4,2,3,false),904);assert.equal(C.points(1,1,1,true),601);
});
test('Overdrive: lädt durch Linien, verdoppelt fünf Züge, lädt dabei nicht',()=>{
  let e={charge:0,od:0};
  e=C.energy(e,3);assert.deepEqual(e,{charge:3,od:0,mult:1,ignite:false});
  e=C.energy(e,5);assert.deepEqual(e,{charge:0,od:5,mult:1,ignite:true});
  for(let left=4;left>=0;left--){e=C.energy(e,2);assert.deepEqual(e,{charge:0,od:left,mult:2,ignite:false})}
  assert.equal(C.energy(e,0).mult,1);
});
test('Level wachsen mit den Linien',()=>{
  assert.deepEqual(C.level(0),{level:1,into:0,need:10});
  assert.deepEqual(C.level(10),{level:2,into:0,need:15});
  assert.deepEqual(C.level(26),{level:3,into:1,need:20});
});
test('Tagesaufgaben: drei verschiedene, je Tag gleich',()=>{
  for(let d=20000;d<20060;d++){
    const t=C.tasks(d);assert.deepEqual(t,C.tasks(d));
    assert.equal(new Set(t.map(x=>x.type)).size,3);
    t.forEach(x=>assert.ok(x.goal>0));
  }
});
test('Fortschritt: Linien und Doppel zählen auf, Combo und Punkte als Bestwert',()=>{
  const list=[{type:'lines',goal:5},{type:'multi',goal:2},{type:'combo',goal:4}];
  let p=C.progress(list,[0,0,0],{lines:2,combo:3,score:100});assert.deepEqual(p,[2,1,3]);
  p=C.progress(list,p,{lines:4,combo:1,score:200});assert.deepEqual(p,[5,2,3]);
  assert.deepEqual(C.progress([{type:'score',goal:500}],[300],{lines:0,combo:0,score:200}),[300]);
});
test('Serie: wächst an Folgetagen, beginnt nach Lücke neu, zählt einen Tag nur einmal',()=>{
  assert.deepEqual(C.streak({count:0,day:0},100),{count:1,day:100});
  assert.deepEqual(C.streak({count:1,day:100},101),{count:2,day:101});
  assert.deepEqual(C.streak({count:2,day:101},101),{count:2,day:101});
  assert.deepEqual(C.streak({count:2,day:101},103),{count:1,day:103});
});
