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
      s.crates=[{x:c.x,y:c.y,ground:true,kind:s.elan?'secours':'soin'}];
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
    assert.equal(s.railParts.length,4);
    for(const dir of [-1,1]){
      const x=dir<0?R:s.W-R, edge=dir<0?0:s.W;
      const parts=s.railParts.filter(p=>p.x===edge);
      assert.ok(parts.reduce((v,p)=>v+p.bottom-p.top,0)<s.soup*.36);
      for(const y of [-20,40,.44*s.soup,s.soup-90]){
        const b={x,y,vx:400*dir,vy:0,rub:0};
        s.stepBody(b);assert.ok(b.vx*dir>0);
      }
      for(const p of parts){
        const y=(p.top+p.bottom)/2, old=s.brokenRails;
        const b={x,y,vx:400*dir,vy:0,rub:0};
        s.stepBody(b);assert.ok(b.vx*dir<0);
        assert.equal(s.brokenRails,old);
        const c=s.chars[0];
        Object.assign(c,{x,y,vx:400*dir,vy:0,ground:false});
        s.stepBody(c);assert.ok(c.vx*dir<0);
        assert.equal(s.brokenRails,old|p.bit);
        Object.assign(c,{x,y,vx:400*dir,vy:0});
        s.stepBody(c);assert.ok(c.vx*dir>0);
        s.breakRails(p.bit);
      }
    }
    assert.equal(s.events.filter(e=>e.t==='shatter').length,4);
    assert.equal(s.brokenRails,15);
    if(!s.elan){
      const o=arena();o.load(JSON.parse(JSON.stringify(s.state())));
      assert.equal(o.brokenRails,15);
    }
    if(s.elan){
      const c=s.chars[0];c.y=s.soup-60;
      const p=s.path(c,{k:'ressort',u:{x:0,y:1}});
      assert.ok(p.fall && p.fall<10);
    }
  }
  {
    const s=arena(), p=s.railParts[0],y=(p.top+p.bottom)/2;
    s.mask.fill(0);
    const c=s.chars[0];
    Object.assign(c,{x:65,y,ground:false,vx:0,vy:0});
    if(s.elan){
      const v={x:-690,y:0};
      const forecast=s.path(c,{v},.2);
      assert.ok(forecast[3][0]>R);
      assert.equal(forecast.breaks,p.bit);
      const bomb=s.path(c,{k:'bombe',u:{x:-1,y:0}},.2);
      // La nouvelle Bombe de rayon 188 atteint les deux tronçons du même côté.
      const both=p.bit|s.railParts[1].bit;
      assert.equal(bomb.breaks,both);
      assert.equal(bomb[3][0],c.x); // Aucune poussée sur le lanceur immobile.
      const moving=s.path({...c,vx:-690},{k:'bombe',u:{x:1,y:0}},.2);
      assert.equal(moving.breaks,both);
      assert.ok(moving[3][0]<0); // L'élan initial traverse la barre détruite.
      const copy=s.clone();
      copy.unleash(copy.chars[0],{k:'bombe',u:{x:-1,y:0}});
      assert.equal(copy.brokenRails,both);
    }else{
      const shot={w:'tomate',x:10,y,vx:-400,vy:0,r:8,age:0};
      assert.equal(s.flight(shot,[],true),'boom');
    }
    assert.equal(s.brokenRails,0);
    s.explode('tomate',35,y,0);
    assert.equal(s.brokenRails,p.bit);
    if(s.elan){
      Object.assign(c,{x:65,y,vx:0,vy:0});
      const path=s.path(c,{v:{x:-690,y:0}},.2);
      assert.ok(path[3][0]<0);
    }
    s.soup=s.railParts[1].top;
    assert.equal(s.railAt(0,s.soup,0),undefined);
  }
  console.log(Mode===Elan?'Catapulte':fast?'Éclair':'Classique','OK');
}
