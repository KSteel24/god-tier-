// node --test games/glutwerk/
const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').match(/<script id="core">([\s\S]*?)<\/script>/)[1];
const C=new Function(src+';return {N,SHAPES,fits,canPlaceAnywhere,place,solvable,deal,points}')();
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
