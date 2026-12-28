'use strict';
// node tests/soupe.cjs
const assert=require('node:assert/strict');
const {Elan}=require('../elan.js');
const {Sim,R}=require('../sim.js').Patatrac;
const {Univers}=require('../univers.js');
const players=['patate','radis','brocoli'].map(id=>({veg:{id}}));
for(const [Mode,fast] of [[Elan,false],[Sim,false],[Sim,true]]){
  const arena=()=>new Mode({seed:82,W:1024,H:690,uni:Univers[0].phys,players,fast});
  for(const hp of [1,22,100]){
    const s=arena(),c=s.chars[1];s.play([]);
    Object.assign(c,{x:1,y:s.soup-3,vy:430,vx:0,ground:false,hp,boing:1,shield:1,lastHit:0});
    s.step();assert.equal(c.alive,false);assert.equal(c.hp,0);
    assert.equal(s.chars[0].kills,1);
    s.scald(c);assert.equal(s.events.filter(e=>e.t==='die' && e.id===1).length,1);
  }
  {
    const s=arena(),c=s.chars[0];
    const pickup=()=>{
      s.crates=[{x:c.x,y:c.y,ground:true,kind:s.elan?'or':'soin'}];
      s.stepCrates();assert.ok(c.rescue);
    };
    pickup();pickup();
    assert.equal(s.events.filter(e=>e.t==='pick' && e.armed).length,1);
    if(!s.elan){
      const o=arena();o.load(JSON.parse(JSON.stringify(s.state())));
      assert.ok(o.chars[0].rescue);
    }
    c.hp=1; c.y=s.soup;c.x=-140;s.checkSoup();
    assert.ok(c.alive && c.fly && !c.rescue);
    assert.equal(s.events.filter(e=>e.t==='rescue').length,1);
    for(let i=0;i<120 && c.fly;i++) s.retrieve(c);
    assert.ok(!c.fly && c.ground && c.alive && c.y<s.soup && s.touch(c.x,c.y+2,R));
    c.y=s.soup; s.checkSoup(); assert.equal(c.alive,false);
  }
  {
    const s=arena(), c=s.chars[0];c.rescue=true;
    s.mask.fill(0);c.y=s.soup;s.checkSoup();
    assert.equal(c.alive,false);
  }
  {
    const s=arena();s.mask.fill(0);
    for(const dir of [-1,1]){
      const x=dir<0?R:s.W-R;
      const b={x,y:80,vx:400*dir,vy:0,rub:0};
      s.stepBody(b);assert.ok(b.vx*dir<0);
      Object.assign(b,{x,y:s.soup-90,vx:400*dir});
      s.stepBody(b);assert.ok(b.vx*dir>0);
    }
    if(s.elan){
      const c=s.chars[0];c.y=s.soup-60;
      const p=s.path(c,{k:'ressort',u:{x:0,y:1}});
      assert.ok(p.fall && p.fall<10);
    }
  }
  console.log(Mode===Elan?'Catapulte':fast?'Éclair':'Classique','OK');
}
