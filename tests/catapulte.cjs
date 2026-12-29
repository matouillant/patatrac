'use strict';
// node tests/catapulte.cjs [nombre de parties entre bots]
const assert=require('node:assert/strict');
const {Elan,CARTES}=require('../elan.js');
const {Univers}=require('../univers.js');
const {rng}=require('../sim.js').Patatrac;
const players=['patate','piment','radis','brocoli'].map(id=>({veg:{id}}));
function arena(seed=907, selection=[]) {
  const s=new Elan({players,seed,selection,W:742,H:1040,uni:Univers[0].phys});
  s.nextCrate=null;
  return s;
}
function flight(s,plans) {
  s.play(plans); for(let i=0;i<120 && s.phase==='act';i++)s.step();
  assert.ok(['freeze','over'].includes(s.phase));
}
function settle(s,plans) {
  s.play(plans); for(let i=0;i<1000 && !['over','plan'].includes(s.phase);i++)s.step();
  assert.ok(['plan','over'].includes(s.phase));
  for (const c of s.chars) {
    assert.ok([c.x,c.y,c.damage,c.vx,c.vy].every(Number.isFinite));
    assert.ok(c.energy>=0 && c.energy<=5);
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
for (const damage of [0,22,100,180]){
  const s=arena(), c=s.chars[0];c.damage=damage;s.scald(c);
  assert.equal(c.alive,false);
}
assert.deepEqual([0,24,25,49,50,79,80,150].map(Elan.cooking),[0,0,1,1,2,2,3,3]);
// Même attaque, mêmes positions. Le cumul d’avant le coup règle la poussée.
assert.deepEqual([0,25,50,100,150].map(Elan.knockback),[1,1.5,2,3,3.5]);
assert.ok(Elan.knockback(300)>3.5 && Elan.knockback(1000)<4);
{
  const s=arena(913),[a,b]=s.chars;
  s.hurt(b,99,a.id);s.hurt(b,18,a.id);
  assert.equal(a.dealt,117);assert.equal(b.damage,117);assert.ok(b.alive);
  const copy=s.clone();copy.hurt(copy.chars[1],5,0);
  assert.equal(b.damage,117);
  s.round=1;const force=s.impulse(b);
  s.round=6;assert.ok(s.impulse(b)>force);
  b.shield=1;s.hitPower(a,b,1,0,660,15);
  assert.equal(b.damage,117);assert.equal(b.shield,0);
}
for(const kind of ['gant','bombe','collision','renvoi']){
  const base=arena(913);
  const speed=[0,50,100,150].map(damage=>{
    const s=base.clone(),[a,b]=s.chars;
    Object.assign(a,{x:200,y:40,vx:0,vy:0,ground:false});
    Object.assign(b,{x:240,y:40,vx:0,vy:0,damage,ground:false});
    switch(kind){
      case 'gant':s.hitPower(a,b,1,0,660,15);break;
      case 'bombe':s.explode('dynamite',a.x,a.y,a.id);break;
      case 'collision':a.vx=360;s.bump(a,b);break;
      case 'renvoi':a.shield=2;s.block(a,b.id);break;
    }
    assert.ok(b.damage>damage && b.alive,kind);
    return Math.hypot(b.vx,b.vy);
  });
  assert.ok(speed.every((v,i)=>v>0 && (!i||v>speed[i-1])),kind);
  assert.ok(Math.abs(speed[1]/speed[0]-2)<1e-6,kind);
  assert.ok(Math.abs(speed[2]/speed[0]-3)<1e-6,kind);
}
const u={x:.8,y:-.6};
for(const deck of Object.values(Elan.DECKS)){
  assert.ok(Elan.valid(deck));
  const s=arena(147,deck);
  assert.deepEqual(s.chars[0].hand.map(q=>q.k),[...Elan.BASE,...deck]);
  for(const c of s.chars){
    assert.deepEqual(c.hand.slice(0,2).map(q=>q.k),['fusee','bouclier']);
    assert.ok(Elan.valid(c.hand.slice(2).map(q=>q.k)));
    assert.equal(c.energy,2);
  }
}
// Toutes les combinaisons de quatre cartes du catalogue doivent être autorisées.
{
  const catalog=Elan.KINDS.filter(k=>!Elan.BASE.includes(k));
  function verify(deck,start){
    assert.ok(Elan.valid(deck),deck.join(','));
    if(deck.length===4)return;
    for(let i=start;i<catalog.length;i++)verify([...deck,catalog[i]],i+1);
  }
  verify([],0);
  const deck=['geant','echange','portail','tornade'];
  const s=arena(147,deck),c=s.chars[0];
  assert.deepEqual(c.hand.map(q=>q.k),[...Elan.BASE,...deck]);
  assert.equal(c.energy,2);
  assert.deepEqual(Elan.choices(c),[0,1]);
  flight(s,[]);settle(s,[]);
  assert.equal(c.energy,3);
  assert.deepEqual(Elan.choices(c),[0,1,4,5]);
  flight(s,[]);s.play([{i:4,u}]);
  assert.equal(c.energy,0);
  assert.deepEqual(Elan.choices(c),[0,1]);
}
for(const bad of [null,['fusee'],['bouclier'],['mine'],['inconnu'],['gant','gant'],
  ['gant','glace','ballon','ressort','ancre']])assert.ok(!Elan.valid(bad));
{
  const s=arena(123,['geant']),c=s.chars[0];
  flight(s,[]);
  assert.deepEqual(Elan.choices(c),[0,1]);
  for(const i of [2,-1,3,1.5]){
    const f=s.clone(); f.play([{i,u}]);
    assert.equal(f.chars[0].energy,2);
    assert.ok(!f.events.some(e=>e.t==='power'));
  }
  for(const i of [0,1]){
    const f=s.clone(); f.chars[0].energy=0; f.play([{i,u}]);
    assert.ok(f.events.some(e=>e.t==='power'));
    assert.equal(f.chars[0].energy,0);
  }
  settle(s,[]);assert.equal(c.energy,3);
  s.nextCrate=null;flight(s,[]);settle(s,[]);assert.equal(c.energy,4);
}
function pick(s,c,kind,card){
  s.crates=[{x:c.x,y:c.y,ground:true,kind,card}];
  s.stepCrates();
  assert.equal(s.crates.length,0);
  assert.equal(s.events.at(-1).kind,kind);
}
{
  const s=arena(118,['bombe']),c=s.chars[0];
  c.energy=1;pick(s,c,'charge');assert.equal(c.energy,3);
  pick(s,c,'charge');assert.equal(c.energy,5);
  pick(s,c,'or');assert.equal(c.hand.filter(q=>q.or).length,1);
  c.energy=0;pick(s,c,'secours');assert.ok(c.rescue);
  pick(s,c,'secours');assert.equal(c.energy,2);
  pick(s,c,'rare','mine');pick(s,c,'rare','trou');
  assert.equal(c.energy,4);assert.equal(c.hand.length,4);assert.equal(c.hand[3].k,'mine');
  pick(s,c,'or');pick(s,c,'or');pick(s,c,'or');assert.equal(c.energy,5);
  assert.equal(c.hand[3].or,false);
}
for (const k of Elan.KINDS)for(const or of [false,true]) {
  const s=arena(913,Elan.BASE.includes(k)?[]:[k]);flight(s,[]);
  const c=s.chars[0],i=c.hand.findIndex(q=>q.k===k);
  c.energy=5;c.hand[i].or=or;
  const plans=[{i,u}],snap=JSON.stringify(s.chars);
  const v=s.vise(c,{k,or,u});assert.ok(v.pts.length);
  s.finale(plans);assert.equal(JSON.stringify(s.chars),snap);
  const f=s.clone();f.play(plans);
  assert.equal(f.chars[0].energy,5-Elan.cost(c.hand[i]));
  assert.deepEqual(f.chars[0].hand[i],{k,or:false});
  settle(s,plans);assert.ok(s.events.some(e=>e.t==='power' && e.k===k && e.or===or));
}
for(const k of Elan.LEGENDS){
  const s=arena(913,Elan.DECKS.Chaos);flight(s,[]);
  const c=s.chars[0],plans=[{i:6,u}],soup=s.soup;
  pick(s,c,'rare',k);
  const snap=JSON.stringify(s.chars);
  s.vise(c,{k,u});s.finale(plans);
  assert.equal(JSON.stringify(s.chars),snap);
  const f=s.clone();f.play(plans);
  assert.equal(f.chars[0].hand.length,6);
  assert.equal(f.chars[0].energy,k==='voleur'?4:2);
  switch(k){
    case 'apocalypse':assert.equal(f.projs.length,7);break;
    case 'tsunami':assert.ok(f.soup<soup);break;
    case 'trou':assert.equal(f.vortex.t,1);break;
    case 'mine':assert.equal(f.projs[0].w,'tnt');break;
    case 'architecte':f.placeRings();assert.ok(f.ices[0].permanent);break;
    case 'voleur':assert.equal(f.chars.filter(q=>q.energy===0).length,1);break;
    case 'inversion':assert.ok(f.reverse>0);break;
    case 'demolition':assert.equal(f.brokenRails,15);break;
    default:assert.fail(k);
  }
  settle(s,plans);
}
for(const [a,b] of [['bombe','bouclier'],['echange','ancre']]) {
  const s=arena(911,[a]);flight(s,[]);
  const [c,o]=s.chars;Object.assign(c,{x:200,y:40,energy:5});Object.assign(o,{x:268,y:40});
  o.hand[0]={k:b,or:true};
  s.play([{i:2,u:{x:1,y:0}},{i:0,u:{x:-1,y:0}}]);assert.equal(o.damage,0);
  assert.ok(s.events.some(e=>e.t==='counter' && e.gain===Number(b==="ancre") && e.id===o.id));
  const energy=2+Number(b==="ancre")-CARTES[b].cost;
  assert.equal(o.energy,energy);
  s.counter(o,c.id);assert.equal(o.energy,energy);
  if(a==='bombe')assert.ok(c.damage>0);else assert.equal(c.x,200);
}
// Intentions : la carte et la cible annoncées sont celles du plan.
{
  const s=arena(911,['bombe']);flight(s,[]);
  const [c,o]=s.chars;Object.assign(c,{x:200,y:40,energy:5});Object.assign(o,{x:268,y:40});
  for(const q of s.chars.slice(2))Object.assign(q,{x:700,y:60});
  assert.deepEqual(s.intent(c,null),{kind:'attend'});
  const n=s.intent(c,{i:2,u:{x:1,y:0}});
  assert.equal(n.kind,'attaque');assert.equal(n.k,'bombe');assert.equal(n.to[0],o.id);
  assert.equal(s.intent(c,{i:1,u}).kind,'defense');
}
// Le joueur peut être la deuxième victime d'une zone.
{
  const s=arena();flight(s,[]);
  for(const [i,x] of [450,330,390,690].entries())Object.assign(s.chars[i],{x,y:100,ground:false});
  const bot=s.chars[1];bot.hand[2]={k:'bombe'};
  const n=s.intent(bot,{i:2,u:{x:1,y:0}});
  assert.deepEqual(n.to,[2,0]);
}
// Les pouvoirs sans propulsion préservent l'élan indépendamment du geste.
{
  const s=arena();flight(s,[]);s.mask.fill(0);s.rings=[];
  const c=s.chars[0];Object.assign(c,{x:220,y:80,ground:false,vx:253,vy:-42});
  for(const k of ['bouclier','aimant','tornade','bombe','essaim','voleur','apocalypse','mine','trou','inversion','demolition']){
    assert.ok(CARTES[k].inertia);
    for(const x of [-1,1]){
      const q={k,or:false,u:{x,y:0}},o=s.clone(),b=o.chars[0];
      assert.deepEqual([...s.path(c,q,.4)],[...s.path(c,{},.4)]);
      o.unleash(b,q);
      assert.deepEqual([b.x,b.y,b.vx,b.vy],[c.x,c.y,c.vx,c.vy],k);
    }
  }
  assert.ok(CARTES.bouclier.direct && !CARTES.fusee.direct && !CARTES.essaim.direct);
}
for(const [energy,dam,gain,heat] of [[4,40,1,25],[5,9,0,9],[0,30,3,25]]){
  const s=arena();flight(s,[]);const [c,o]=s.chars;
  Object.assign(c,{x:20,y:90,damage:dam,energy});
  Object.assign(o,{x:70,y:90,damage:0,energy:4});
  c.hand.push({k:'voleur',once:true});
  s.play([{i:c.hand.length-1,u:{x:1,y:0}}]);
  assert.deepEqual([c.energy,o.energy,c.damage,o.damage],[energy+gain,4-gain,dam-heat,heat]);
  assert.equal(s.events.find(e=>e.t==='steal').gain,gain);
}
// Un duel immobile doit aussi se finir, sans butin.
{
  const s=arena();s.startDuel(s.chars.slice(0,4));const y=s.soup;
  flight(s,[]);settle(s,[]);
  assert.equal(s.phase,'plan');assert.ok(s.soup<y && !s.nextCrate && !s.crates.length);
  s.chars[2].damage=140;
  flight(s,[]);settle(s,[]);
  assert.equal(s.phase,'over');assert.equal(s.winner,2);assert.ok(s.onPoints);
}
// Fissure annoncée, effondrement réel, pas de dorure gratuite au tour 3.
{
  const s=arena(123);s.round=2;s.log[2]=[];s.finish();
  assert.ok(s.fracture);
  const {x0,x1,top}=s.fracture,x=Math.floor((x0+x1)/2),y=top[x-x0]+7;
  assert.ok(s.solid(x,y));
  const o=s.clone(),a=o.chars[0];
  Object.assign(a,{x,y:y-34,ground:false,vx:0,vy:0});
  o.unleash(a,{k:'enclume',u:{x:0,y:1}});
  for(let i=0;i<5 && o.fracture;i++)o.drive(a);
  assert.ok(o.events.some(e=>e.t==='collapse' && e.owner===a.id));
  assert.ok(s.solid(x,y) && !o.solid(x,y) && !o.fracture);
  flight(s,[]);settle(s,[]);
  assert.ok(s.events.some(e=>e.t==='collapse'));
  assert.ok(!s.events.some(e=>e.t==='golden'));
  assert.ok(s.chars.every(c=>c.hand.every(q=>!q.or)));
}
{
  const s=arena();flight(s,[]);const [a,b]=s.chars;
  Object.assign(a,{x:110,y:80,vx:330,vy:0,boing:1,ground:false,pull:200});
  Object.assign(b,{x:150,y:80,vx:0,vy:0,ground:false});
  s.bump(a,b);
  s.props=[{k:'tonneau',x:130,y:80}];s.magnets(a);
  assert.ok(s.props[0].fuse>0 && s.props[0].by===0);
  a.k='gant';s.hitPower(a,b,-1,0,660,15);
  const before=b.damage,rail=s.railParts[0];
  Object.assign(b,{x:10,y:(rail.top+rail.bottom)/2,vx:-500});s.rails(b,60);
  assert.equal(b.damage,before+16);
  assert.deepEqual(s.events.filter(e=>e.t==='combo').map(e=>e.name),['Rebond aérien','Baril aimanté','Coup de mur']);
}
// Une copie avancée jusqu'à l'arrêt sur image donne exactement le même monde.
{
  const s=arena(321),plans=s.chars.map((c,i)=>({v:{x:i%2?-260:260,y:-420}})),o=s.clone();
  flight(o,plans);flight(s,plans);
  assert.deepEqual(o.chars.map(c=>[c.x,c.y,c.vx,c.vy,c.energy]),s.chars.map(c=>[c.x,c.y,c.vx,c.vy,c.energy]));
}
// Tous tombés au même tour : duel à 150 %, puis un vainqueur.
for(const who of [[0,1,2,3],[1,3]]){
  const s=arena(77);
  for(const c of s.chars)if(!who.includes(c.id))Object.assign(c,{alive:false,lives:0,round:0});
  flight(s,[]);
  for(const c of s.chars)if(c.alive){c.rescue=false;c.y=s.soup+3;c.ground=false;}
  settle(s,[]);
  assert.equal(s.phase,'plan');assert.ok(s.duel);
  assert.deepEqual(s.chars.filter(c=>c.alive).map(c=>c.id),who);
  for(const i of who){const c=s.chars[i];assert.equal(c.damage,150);assert.equal(c.energy,5);assert.ok(c.ground && s.touch(c.x,c.y+2,22));}
  for(const c of s.chars)if(c.alive){c.y=s.soup+3;c.ground=false;}
  flight(s,[]);if(s.phase!=='over')settle(s,[]);
  assert.equal(s.phase,'over');assert.ok(who.includes(s.winner));
}
// À égalité parfaite, l'ordre de la liste n'avantage personne.
{
  const won=new Set();
  for(let seed=1;seed<40;seed++){const s=arena(seed);for(const c of s.chars)Object.assign(c,{round:2,fell:3});won.add(s.lastFallen().id);}
  assert.equal(won.size,4);
}
// Une cible qui percute un troisième légume prolonge le coup du lanceur.
{
  const s=arena(),[a,b,c]=s.chars;
  for(const [i,o] of [a,b,c].entries())Object.assign(o,{x:100+i*40,y:60,vx:0,vy:0,ground:false});
  s.hitPower(a,b,1,0,1050,15);s.bump(b,c);
  assert.ok(c.damage>10 && c.lastHit===a.id);
  assert.ok(s.events.some(e=>e.t==='chain' && e.count===2 && e.id===a.id));
  s.scald(c);
  assert.equal(a.kills,1);
  assert.ok(s.events.some(e=>e.t==='die' && e.by===a.id && e.chain));
  s.finish();assert.deepEqual([a.energy,b.energy],[5,3]);
}
// La charge survit à un tour sans choc et ne s'applique qu'une fois.
{
  const s=arena(),[a,b]=s.chars;
  a.hand.push({k:'piment',or:false});
  a.spice=1;s.rest(a);assert.equal(a.spice,1);
  assert.ok(!Elan.usable(a,a.hand.length-1));
  Object.assign(a,{x:121,y:50,vx:530,vy:0,ground:false});
  Object.assign(b,{x:161,y:50,vx:0,vy:0,ground:false});
  s.bump(a,b);assert.ok(b.damage>=14);assert.equal(a.spice,0);assert.ok(Elan.usable(a,a.hand.length-1));
  Object.assign(a,{ric:3,vx:500,vy:0});
  for(let n=2;n>=0;n--){const v=a.vx;s.rebound(a,v);assert.ok(a.vx>v);assert.equal(a.ric,n);}
}
// Les essais des bots ne doivent pas attacher les légumes dans la vraie partie.
{
  const s=arena(913,['filet']);flight(s,[]);
  const locked=s.clone();locked.play([{i:2,u:{x:1,y:0}}]);
  assert.equal(locked.links.length,0);assert.equal(locked.chars[0].energy,2);
  const copy=s.clone();copy.chars[0].energy=3;copy.play([{i:2,u:{x:1,y:0}}]);
  assert.equal(copy.links.length,1);assert.equal(s.links.length,0);
}
// En duel le lanceur prend le risque de se faire tirer avec sa cible.
{
  const s=arena(),[a,b]=s.chars;
  s.chars.length=2;
  Object.assign(a,{x:100,y:120,vx:0,vy:0});Object.assign(b,{x:580,y:120,vx:0,vy:0});
  const link=s.tie(a,{x:1,y:0},false);
  assert.deepEqual([link.a,link.b],[b.id,a.id]);
  s.links=[link];s.tension();assert.ok(a.vx>0 && b.vx<0);
  a.alive=false;s.tension();assert.equal(s.links.length,0);
}
{
  const s=arena(),[a,b]=s.chars;
  s.round=2;flight(s,[]);assert.equal(s.nextCrate.kind,'rare');
  assert.ok(Elan.LEGENDS.includes(s.nextCrate.card));
  a.pull=300;s.crates=[{x:a.x+125,y:a.y,ground:true}];s.magnets(a);
  assert.ok(!s.crates[0].ground && s.crates[0].vx<0);
  s.round=7;s.startDuel([a,b]);assert.equal(s.duelEnd,8);
}
// Une frappe en haut rabat, une frappe en bas soulève. Le viseur montre la même impulsion.
for(const k of ['gant','bombe','fusee'])for(const sign of [-1,1])for(const dy of [-18,0,18]){
  const s=arena(913,[k]),[a,b]=s.chars;
  s.mask.fill(0);s.rings=[];s.props=[];s.chars.length=2;
  for(const c of s.chars)Object.assign(c,{x:330,y:190,vx:0,vy:0,ground:false});
  b.x+=sign*92;
  // Le gant passe au-dessus / au-dessous d'une même cible.
  if(k!=='gant')b.y+=dy;
  const angle=k==='gant'?-dy/92:0;
  const move={k,u:{x:sign*Math.cos(angle),y:Math.sin(angle)}};
  const aim=s.vise(a,move).foes[0];assert.ok(aim?.contact,k);
  b.shield=1;
  const protectedHit=s.vise(a,move).foes[0];
  assert.ok(protectedHit.blocked && !protectedHit.f && b.shield===1);
  b.shield=0;
  s.unleash(a,move);
  if(k==='fusee')for(let j=0;j<20&&!b.damage;j++){s.drive(a);s.bump(a,b);}
  const v=Math.hypot(b.vx,b.vy);assert.ok(v>0 && b.vx*sign>0);
  assert.ok(Math.abs(aim.dx-b.vx/v)<1e-6 && Math.abs(aim.dy-b.vy/v)<1e-6,k);
  if(dy)assert.ok(b.vy*dy>0,k);
  else if(k!=='fusee')assert.equal(b.vy,0);
}
console.log('Visée, impacts, duel, chaînes, recharge, caisses et pouvoirs 3.9 OK');
console.log('Decks, énergie, caisses, projections, cuisson, contres, prévisions, 38 variantes et 8 légendaires OK');
if(Number(process.argv[2])>0){
const games=Number(process.argv[2]||30), rows=[];
const T=Date.now();
for(let i=0;i<games;i++){
 const n=2+i%3,tall=(Math.floor(i/3)%2)===0, seed=500+i+Number(process.argv[3]||0);
 const rand=rng(seed*901);
 const s=new Elan({W:tall?742:1344,H:tall?1040:690,uni:Univers[i%5].phys,seed,players:['patate','brocoli','avocat','chou'].slice(0,n).map(id=>({veg:{id}}))});
 let pick=0,first=0;
 while(s.phase!=='over'){
  assert.ok(s.round<=23,seed);
  const plans=s.chars.map(c=>s.think(c.id,Number(process.argv[4]||1),rand));
  if(s.phase==='freeze') for(const [j,p] of plans.entries())if(p) assert.ok(Elan.usable(s.chars[j],p.i));
  s.play(plans);
  for(let t=0;t<1000&&['act','after'].includes(s.phase);t++)s.step();
  pick+=s.events.filter(e=>e.t==='pick').length;
  if(!first && s.chars.some(c=>!c.alive))first=s.round;
  s.events.length=0;
 }
 const r={seed,n,tall,round:s.round,pick,first};rows.push(r);
 console.log([seed,n,tall?'P':'L',s.round,first,pick].join(' '));
}
for(const j of [2,3,4,0]){
 const a=rows.filter(q=>!j||q.n===j); const mean=key=>(a.reduce((s,o)=>s+o[key],0)/a.length).toFixed(2);
 console.log('RESULT',j,a.length,mean('round'),mean('first'),mean('pick'),a.filter(o=>o.round>=5&&o.round<=8).length,(Date.now()-T)/1000);
}
}
