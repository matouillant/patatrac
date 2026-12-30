'use strict';
const assert=require('node:assert/strict');
const {Elan}=require('../elan.js');
const {Univers}=require('../univers.js');
const right={x:1,y:0};
function setup(simple=true){
  const players=['patate','brocoli','radis'].map(id=>({veg:{id}}));
  const s=new Elan({players,seed:40000,W:1344,H:690,uni:Univers[0].phys,selection:['gant'],simple});
  s.mask.fill(0);s.props=[];
  s.play([]);s.phase='freeze';
  for(const [i,c] of s.chars.entries())Object.assign(c,{x:200+i*200,y:200,vx:0,vy:0,ground:false});
  return s;
}
function shoot(s,u=right,guard=false){
  const aim=s.vise(s.chars[0],{k:'petitpois',u});
  assert.equal(s.projs.length,0);
  s.play([{i:2,u},guard?{i:1,u:right}:null]);
  for(let n=0;n<70 && s.projs.length;n++)s.stepEggs();
  assert.equal(s.projs.length,0);
  return aim;
}
{
  const s=setup(false),a=s.chars[0];
  assert.deepEqual(a.hand.map(h=>h.k),['fusee','bouclier','gant']);
  assert.equal(a.energy,2);
  assert.equal(Elan.valid(['petitpois']),false);
  assert.equal(Elan.KINDS.length-Elan.BASE.length,17);
}
{
  const s=setup(),[a,b,c]=s.chars;
  for(const o of s.chars){
    assert.deepEqual(o.hand.map(h=>h.k),['fusee','bouclier','petitpois']);
    assert.deepEqual(Elan.choices(o),[0,1,2]);
  }
  assert.equal(s.nextCrate,null);assert.deepEqual(s.rings,[]);
  a.vx=50;a.vy=-130;
  const aim=shoot(s);
  assert.deepEqual([a.vx,a.vy],[50,-130]);
  assert.equal(aim.foes[0].id,b.id);
  assert.equal(b.damage,12);assert.equal(c.damage,0);
  assert.ok(b.vx>0 && b.vy===0);
  s.scald(b);s.finish();
  assert.equal(a.energy,0);assert.ok(a.hand.every(h=>!h.or));
  assert.ok(!s.events.some(e=>['koBonus','recharge','gild'].includes(e.t)));
  s.round=3;s.planCrate();assert.equal(s.nextCrate,null);
}
for(const angle of [-.11,.11]){
  const s=setup(),b=s.chars[1];
  const aim=shoot(s,{x:Math.cos(angle),y:Math.sin(angle)});
  assert.ok(aim.foes[0].dy*angle<0);
  assert.ok(Math.abs(aim.foes[0].dy-b.vy/Math.hypot(b.vx,b.vy))<1e-8);
}
{
  const s=setup(),[a,b]=s.chars;
  shoot(s,right,true);
  assert.equal(b.damage,0);assert.equal(b.shield,0);
  assert.equal(a.damage,12);assert.equal(a.lastHit,b.id);assert.ok(a.vx<0);
  s.finish();assert.equal(Elan.usable(b,1),false);
  s.play([]);s.finish();assert.equal(Elan.usable(b,1),true);
}
{
  const s=setup();
  for(let y=140;y<=260;y++)s.mask.fill(1,y*s.W+300,y*s.W+305);
  assert.equal(shoot(s).shot.kind,'wall');
  assert.equal(s.chars[1].damage,0);
  assert.ok(!s.solid(301,200));
}
{
  const s=setup();
  s.props=[{k:'tonneau',x:310,y:200,ground:true}];
  assert.equal(shoot(s).shot.kind,'barrel');assert.ok(s.props[0].fuse>0);
  assert.equal(s.props[0].by,0);
}
{
  const s=setup();
  const rail=s.railParts[0];
  s.chars[0].y=(rail.top+rail.bottom)/2;
  assert.equal(shoot(s,{x:-1,y:0}).shot.kind,'rail');
  assert.ok(s.brokenRails&rail.bit);
}
{
  const s=setup();
  s.chars[1].x=970;s.chars[2].x=1090;
  assert.equal(shoot(s).shot.kind,'range');
  assert.ok(s.chars.every(c=>!c.damage));
}
console.log('OK · Arsenal simple, parades, portée, visée, impacts, décors et séparation des règles');
