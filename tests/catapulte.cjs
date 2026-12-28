'use strict';
// node tests/catapulte.cjs [nombre de parties entre bots]
const assert=require('node:assert/strict');
const {Elan,FAVORI}=require('../elan.js');
const {Univers}=require('../univers.js');
const {rng}=require('../sim.js').Patatrac;
const players=['patate','piment','radis','brocoli'].map(id=>({veg:{id}}));
function arena(seed=907, selection=[],cartes=8,portrait=true, uni=0) {
  return new Elan({players, seed, selection, cartes, W:portrait?742:1344,H:portrait?1040:690,uni:Univers[uni].phys});
}
function flight(s,plans) {
  s.play(plans); for(let i=0;i<120 && s.phase==='act';i++)s.step();
  assert.ok(['freeze','over'].includes(s.phase));
}
function settle(s,plans) {
  s.play(plans); for(let i=0;i<1000 && !['over','plan'].includes(s.phase);i++)s.step();
  assert.ok(['plan','over'].includes(s.phase));
  for (const c of s.chars) {
    assert.ok([c.x,c.y,c.hp,c.vx,c.vy].every(Number.isFinite));
    assert.equal(new Set(c.hand.map(q=>q.k)).size,4);
  }
}
{
  const s=arena();
  const c=s.chars[0];
  c.rescue=true;c.y=s.soup;s.scald(c);
  assert.ok(c.fly);
  const old=c.fly.t;
  for(const t of [.5,1.6])s.path({...c},{v:{x:c.vx,y:c.vy}},t);
  assert.equal(c.fly.t,old);
}
for (const hp of [0,22,23,100]){
  const s=arena(), c=s.chars[0];c.hp=hp;s.scald(c);
  assert.equal(c.alive,false);
}
assert.deepEqual([100,76,75,51,50,23,22,0].map(Elan.cooking),[0,0,1,1,2,2,3,3]);
for(const fav of Object.values(FAVORI))for(const n of [4,6,8]) {
  const d=Elan.deck(fav,Elan.KINDS.slice(8),n);
  for(const hero of arena(147,d,n).chars)assert.ok(Elan.valid(hero.hand.map(q=>q.k)));
  assert.equal(d.length,n);assert.equal(d[0],fav);assert.ok(Elan.valid(d));
}
{
  const fixed=new Elan({players,seed:123,W:742,H:1040,uni:Univers[0].phys,
    fixed:true,fav:'bombe',selection:['gant','ballon','portail','ancre','geant'],cartes:8});
  const c=fixed.chars[0],keys=['bombe','gant','ballon','portail'];
  assert.deepEqual(c.hand.map(q=>q.k),keys);
  flight(fixed,[]);
  assert.equal(fixed.swapOffer(c),null);
  const i=c.hand.findIndex(q=>q.or);assert.ok(i>=0);
  fixed.play([{u:{x:1,y:0},i}]);
  assert.deepEqual(c.hand.map(q=>q.k),keys);
  assert.equal(c.hand[i].or,false);
}
for(const size of [4,6,8]){
  const s=arena(123,[],size), c=s.chars[0];
  const hand=c.hand.map(q=>q.k);
  c.bag=[hand[2],hand[1]];
  s.prepareBonus(c);assert.equal(c.bonus,null);
  flight(s,[]);
  assert.equal(c.bonus.gold,hand[1]);
  assert.deepEqual(c.hand.map(q=>q.or),[false,true,false,false]);
  assert.deepEqual(c.hand.map(q=>q.k),hand);
  assert.equal(s.swapOffer(c),null);
  assert.equal(s.replaceCard(c,0),false);
  const snap=JSON.stringify(c);
  s.prepareBonus(c);assert.equal(JSON.stringify(c),snap);
  assert.deepEqual(s.clone().chars[0].bonus,c.bonus);
  s.play([{u:{x:1,y:0},i:1}]);
  assert.ok(s.events.some(e=>e.t==='power' && e.id===0 && e.or && e.k===hand[1]));
  assert.equal(c.hand[1].or,false);
  assert.equal(c.lastDraw.before,hand[1]);
  if(size===4)assert.deepEqual(c.hand.map(q=>q.k),hand);
  else assert.ok(!hand.includes(c.hand[1].k));
}
for(const size of [6,8]){
  const s=arena(123,[],size), c=s.chars[0], hand=c.hand.map(q=>q.k);
  const offer=s.jeu.find(k=>!hand.includes(k));
  c.bag=[offer];
  flight(s,[]);
  const before=JSON.stringify(s.chars[1]),snap=JSON.stringify(c);
  assert.equal(s.swapOffer(c),offer);
  const copy=s.clone();assert.ok(copy.replaceCard(copy.chars[0],1));assert.equal(s.swapOffer(c),offer);
  assert.ok(!s.replaceCard(c,-1));assert.ok(!s.replaceCard(c,4));
  assert.equal(JSON.stringify(c),snap);
  assert.ok(s.replaceCard(c,2));hand[2]=offer;
  assert.deepEqual(c.hand.map(q=>q.k),hand);assert.equal(s.swapOffer(c),null);
  assert.ok(!s.replaceCard(c,1));
  assert.equal(JSON.stringify(s.chars[1]),before);
  s.play([{u:{x:1,y:0},i:2}]);
  assert.ok(s.events.some(e=>e.t==='power' && e.id===0 && e.k===offer));
}
{
  const s=arena(), [c,bot,full]=s.chars;
  c.hand[0].or=true;
  c.bag=[c.hand[1].k,c.hand[0].k];
  bot.bag=[bot.hand[2].k];
  for(const q of full.hand)q.or=true;
  flight(s,[]);
  assert.ok(c.hand[0].or && c.hand[1].or && bot.hand[2].or);
  assert.equal(s.swapOffer(full),null);
  assert.equal(full.cycle,0);
}
for (const k of Elan.KINDS)for(const or of [false,true]) {
  const s=arena(913,[k,'fusee']);flight(s,[]);
  const c=s.chars[0], u={x:.8,y:-.6};
  c.hand=[k,...s.jeu.filter(a=>a!==k)].slice(0,4).map((a,i)=>({k:a,or:or&&!i}));
  const plans=[{i:0,u}];
  const snap=JSON.stringify(s.chars);
  const v=s.vise(c,{k,or,u});assert.ok(v.pts.length);
  s.finale(plans);assert.equal(JSON.stringify(s.chars),snap);
  settle(s,plans);assert.ok(s.events.some(e=>e.t==='power' && e.k===k && e.or===or));
}
for(const [a,b] of [['bombe','bouclier'],['echange','ancre']]) {
  const s=arena(911,[a,b]);flight(s,[]);
  const [c,o]=s.chars;Object.assign(c,{x:200,y:40});Object.assign(o,{x:268,y:40});
  c.hand[0]={k:a};o.hand[0]={k:b,or:true};
  s.play([{i:0,u:{x:1,y:0}},{i:0,u:{x:-1,y:0}}]);assert.equal(o.hp,100);
  if(a==='bombe')assert.ok(c.hp<100);else assert.equal(c.x,200);
}
console.log('Prévisions, cuisson, bonus, pioche, contres et 32 variantes OK');
const count=Number(process.argv[2]||0);
let rounds=0,ko=0,swaps=0,golds=0;const powers=new Set();
for(let i=0;i<count;i++){
  const rand=rng(17321+i),selection=Elan.KINDS.slice(i%16).concat(Elan.KINDS.slice(0,i%16));
  const s=arena(500+i,selection,[4,6,8][i%3],i%2===0,i%5);
  while(s.phase!=='over'){
    assert.ok(s.round<30,'Partie bloquée '+i);
    const plans=()=>s.chars.map(c=>s.think(c.id,1,rand));
    flight(s,plans());
    if(s.phase==='freeze'){
      for(const c of s.chars){
        if(c.bonus?.round===s.round && c.bonus.gold)golds++;
        if(c.id===0 && s.swapOffer(c)){assert.ok(s.replaceCard(c,s.round%4));swaps++;}
      }
      settle(s,plans());
    }
    for(const ev of s.events) if(ev.t==='power')powers.add(ev.k);
    s.events.length=0;
  }
  assert.ok(s.winner>=0 && s.winner<4);
  rounds+=s.round;ko+=s.chars.filter(c=>!c.alive).length;
  if((i+1)%10===0)console.log(i+1, 'parties',rounds,'manches',ko,'K.O.',powers.size,'pouvoirs',swaps,'remplacements',golds,'améliorations');
}
