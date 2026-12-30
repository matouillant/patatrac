'use strict';
// node tests/contacts.cjs
const assert=require('node:assert/strict');
const {Elan}=require('../elan.js');
const {Univers}=require('../univers.js');
const {R,DT}=require('../sim.js').Patatrac;

function setup(uni=Univers[0].phys,tall=false) {
  const players=['patate','brocoli'].map(id=>({veg:{id}}));
  const s=new Elan({players,seed:40000,W:tall?742:1344,H:tall?1040:690,uni,selection:['gant']});
  s.mask.fill(0);s.mask.fill(1,s.W*500);
  s.rings=[];s.props=[];s.nextCrate=null;s.essai=true;
  s.play([]);s.beat=2;
  const [a,b]=s.chars;
  Object.assign(a,{x:420,y:300,ground:false,vx:0,vy:350});
  Object.assign(b,{x:420,y:500-R,ground:true,vx:0,vy:0});
  return {s,a,b};
}
const count=(s,t)=>s.events.filter(e=>e.t===t).length;
function settle(s) {
  let steps=0;
  while(s.phase==='act' && steps*DT<4) {s.step();steps++;}
  assert.ok(s.calm() && steps*DT<4,'Les joueurs doivent se stabiliser sans attendre la limite du tour');
}

for(const {phys} of Univers)for(const tall of [true,false]){
  for (const dx of [0,3,-3]){
    const {s,a,b}=setup(phys,tall);
    a.x+=dx;
    settle(s);
    assert.equal(count(s,'smash'),1);
    assert.equal(count(s,'damage'),1);
    assert.ok(b.damage>0 && b.damage<12);
    assert.equal(a.multi,1);
  }
  const {s,a,b}=setup(phys,tall);
  b.x=600;
  s.props=[{k:'tremplin',x:420,y:485,ground:true}];
  const preview=s.path(a,{},3,true);
  assert.equal(a.hops,0);
  assert.equal(count(s,'boing'),0);
  assert.ok(Math.min(...preview.steps.map(p=>p.y))>240);
  for(const p of preview.steps){
    if(s.phase!=='act')break;
    s.step();assert.equal(a.y,p.y);
  }
  settle(s);
  assert.equal(count(s,'boing'),1);
  assert.equal(a.hops,1);assert.equal(b.hops,0);
  s.phase='plan';s.play([]);
  assert.equal(a.hops,0);
  Object.assign(a,{ground:false,y:470,vy:650});
  s.step();assert.equal(count(s,'boing'),2);
}
{
  const {s,a,b}=setup();
  a.y=b.y-2*R;a.vy=0;
  settle(s);
  assert.equal(b.damage,0);
}
{
  // Le temps seul ne réarme pas une paire. Une vraie séparation le permet,
  // même si le second choc arrive dans l'ordre inverse.
  const {s,a,b}=setup();
  const hit=()=>{Object.assign(a,{x:420,y:300,vx:400,vy:0,ground:false});
    Object.assign(b,{x:464,y:300,vx:0,vy:0,ground:false});s.bump(b,a);};
  hit();
  for(let i=0;i<30;i++){s.clock+=.2;b.x=470;s.bump(a,b);hit();}
  assert.equal(count(s,'smash'),1);
  const copy=s.clone();
  copy.chars[1].x=540;copy.bump(...copy.chars);
  hit();assert.equal(count(s,'smash'),1);
  b.x=530;s.bump(a,b);hit();
  assert.equal(count(s,'smash'),2);
}
console.log('OK · Impulsions, trajectoires, empilements et nouveaux chocs dans les cinq univers');
