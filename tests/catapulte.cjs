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
  const s=arena();flight(s,[]);const c=s.chars[0];
  const before=JSON.stringify(s.chars[1]);
  c.next=c.hand[1].k;
  const kept=c.hand.map(q=>q.k);
  assert.equal(s.bonus(c).kind,'gold');
  assert.equal(s.applyBonus(c,0),false);
  assert.ok(s.applyBonus(c,1));assert.equal(c.hand[1].or,true);
  assert.deepEqual(c.hand.map(q=>q.k),kept);
  assert.equal(JSON.stringify(s.chars[1]),before);
  assert.equal(s.applyBonus(c,2),false);
  assert.equal(s.bonus(c),null);
  const old=c.hand[1].k;
  s.draw(c,1);
  assert.ok(!kept.includes(c.hand[1].k));assert.equal(c.hand[1].or,false);
  assert.equal(c.lastDraw.before,old);
}
for(const size of [4,6,8]){
  const s=arena(123,[],size);flight(s,[]);const c=s.chars[0];
  const hand=c.hand.map(q=>q.k);
  assert.deepEqual(s.bonus(c),s.clone().bonus(s.clone().chars[0]));
  if(size===4){
    assert.equal(s.bonus(c).kind,'gold');
    s.draw(c,0);assert.deepEqual(c.hand.map(q=>q.k),hand);
  }else{
    c.next=s.jeu.find(k=>!hand.includes(k));
    const snap=JSON.stringify(c),offer=s.bonus(c);
    assert.equal(offer.kind,'swap');assert.equal(JSON.stringify(c),snap);
    assert.ok(!s.applyBonus(c,-1));assert.ok(!s.applyBonus(c,4));
    assert.ok(s.applyBonus(c,2));hand[2]=offer.k;
    assert.deepEqual(c.hand.map(q=>q.k),hand);assert.equal(s.bonus(c),null);
    s.play([{u:{x:1,y:0},i:2}]);
    assert.ok(s.events.some(e=>e.t==='power' && e.id===0 && e.k===offer.k));
    assert.ok(!s.applyBonus(c,1));
  }
  for(const q of c.hand)q.or=true;
  s.prepareBonus(c);assert.equal(c.next,null);
  assert.equal(s.bonus(c),null);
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
        const bonus=s.bonus(c);
        if(!bonus)continue;
        if(bonus.kind==='gold'){assert.ok(s.applyBonus(c,bonus.i));golds++;}
        else if(c.id===0){assert.ok(s.applyBonus(c,s.round%4));swaps++;}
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
