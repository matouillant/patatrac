'use strict';
const assert=require('node:assert/strict');
const {Elan}=require('../elan.js');
const {Univers}=require('../univers.js');
function setup(lesson=0){
  const s=new Elan({players:['patate','brocoli'].map(id=>({veg:{id}})),seed:40000,W:1344,H:690,
    uni:Univers[0].phys,selection:['gant'],lesson});
  s.round=1;s.log[1]=[];s.phase='freeze';s.beat=2;s.mask.fill(0);s.rings=[];
  const [a,b]=s.chars;
  for(const [i,c] of s.chars.entries())Object.assign(c,{x:420+130*i,y:120,ground:false,vx:0,vy:0});
  return {s,a,b};
}
const right={x:1,y:0};
function strike(degrees,wall=false,mirror=1){
  const {s,a,b}=setup();
  if(mirror<0)[a.x,b.x]=[b.x,a.x];
  if(wall)for(let y=0;y<240;y++)s.mask.fill(1,y*s.W+460,y*s.W+510);
  const t=degrees*Math.PI/180,u={x:mirror*Math.cos(t),y:Math.sin(t)};
  const {foes}=s.vise(a,{k:'gant',u});
  s.play([{i:2,u},null]);
  if(!foes.length){assert.equal(b.damage,0);return null;}
  const [hit]=foes, v=Math.hypot(b.vx,b.vy);
  assert.equal(b.damage,15);
  assert.ok(Math.abs(hit.dx-b.vx/v)<1e-8 && Math.abs(hit.dy-b.vy/v)<1e-8);
  assert.equal(a.perfects,Number(hit.perfect));
  return {v,dy:hit.dy,name:s.events.find(e=>e.t==='technique').name};
}
for(const mirror of [-1,1]){
  const shot=deg=>strike(deg,false,mirror);
  const center=shot(0),upper=shot(15),smash=shot(-15);
  assert.equal(center.name,'Direct');
  assert.equal(upper.name,'Uppercut');assert.ok(upper.dy<0);
  assert.equal(smash.name,'Smash');assert.ok(smash.dy>0);
  assert.ok(Math.abs(upper.v/center.v-1.2)<1e-8 && upper.v===smash.v);
  assert.ok(shot(25).v<center.v);
  assert.equal(shot(35),null);
  assert.equal(strike(0,true,mirror),null);
  const {s,a,b}=setup();
  b.x=464;a.vx=360;b.vx=-360;a.shield=b.shield=1;a.k=b.k='bouclier';
  if(mirror>0)s.bump(a,b);else s.bump(b,a);
  assert.ok(a.vx<0 && a.vx===-b.vx);
  for(const c of [a,b])assert.deepEqual([c.energy,c.damage,c.shield],[2,0,0]);
}
{
  const {s,a,b}=setup();
  s.play([{i:2,u:right},{i:1,u:right}]);
  assert.equal(b.damage,0);
  s.finish();assert.equal(Elan.usable(b,1),false);
  s.play([null,null]);s.finish();assert.equal(Elan.usable(b,1),true);
  assert.equal(a.still,1);s.play([null,null]);a.ground=true;s.warnRock();assert.equal(s.fracture.camper,a.id);
}
{
  const {s,a,b}=setup();
  s.hurt(b,14,a.id);assert.equal(a.scored,false);
  s.hurt(b,1,a.id);assert.equal(a.scored,true);
  s.finish();assert.equal(a.energy,4);assert.equal(b.energy,3);
  s.play([null,null]);s.finish();assert.equal(a.energy,5);
}
{
  const {s,a,b}=setup();s.hurt(b,15,a.id);s.scald(b);
  assert.equal(a.energy,3);assert.equal(a.kills,1);assert.ok(a.hand.some(h=>h.or));
}
{
  const {s}=setup(1);
  s.planCrate();assert.equal(s.nextCrate,null);assert.equal(s.props.length,0);
}
console.log('OK · Gant, prévisions, obstacles, doubles parades, recharge, fissure et découverte');
