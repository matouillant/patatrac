'use strict';
const assert=require('node:assert/strict');
const {Elan}=require('../elan.js');
const {Univers}=require('../univers.js');
const players=['patate','brocoli','radis','avocat'].map(id=>({veg:{id}}));
let checked=0,reachable=0;
for(const world of Univers)for(const [W,H] of [[742,1040],[1344,690]]){
  for(let i=0;i<10;i++){
    const s=new Elan({players,seed:745+i,W,H,uni:world.phys});
    const c=s.chars[0], k=world.id;
    assert.equal(s.arenaKind,k);
    assert.equal(s.rings.length,2);
    const copy=s.clone(),snapshot=JSON.stringify([s.chars,s.rings,s.events,s.rand.state()]);
    const idx=s.routes[0].findIndex(Boolean);
    if(idx!==-1){
      reachable++;
      const v=s.routes[0][idx],path=s.path(c,{v});
      assert.equal(path.ring,idx);
      assert.ok(path.contact<=Math.ceil(s.gel*60));
      const b=copy.chars[0]; copy.leave(b,v);
      for(let j=0;j<path.contact;j++){
        copy.drive(b);
        if(j%3===0)assert.deepEqual([b.x,b.y],path[j/3]);
      }
      assert.equal(b.ring,idx);
      assert.equal(JSON.stringify([s.chars,s.rings,s.events,s.rand.state()]),snapshot);
    }
    const [a,b]=s.rings;
    for(const r of s.rings)assert.ok(!s.solid(r.x,r.y) && !s.touch(r.x,r.y,22));
    Object.assign(c,{x:a.x,y:a.y,hp:21,vx:90,vy:40});
    s.crossRing(c);
    assert.equal(c.ring,0);
    if(k==='potager')assert.equal(c.hp,39);
    if(k==='bonbons')assert.equal(c.hand.filter(q=>q.or).length,1);
    if(k==='lune')assert.deepEqual([c.x,c.y,c.vx,c.vy],[b.x,b.y,90,40]);
    if(k==='volcan')assert.ok(c.vy<0);
    if(k==='banquise')assert.equal(c.vx,740*a.dir);
    Object.assign(c,{x:b.x,y:b.y});
    s.crossRing(c);
    assert.equal(s.events.filter(e=>e.t==='ring').length,1);
    const other=s.chars[1];
    Object.assign(other,{x:a.x,y:a.y,anchor:1});
    s.crossRing(other);assert.equal(other.ring,-1);
    other.anchor=0;s.crossRing(other);assert.equal(other.ring,0);
    if(k==='potager')assert.equal(other.shield,1);
    s.finish();assert.equal(c.ring,-1);
    checked++;
  }
}
assert.ok(reachable>=95);
console.log(checked,'arènes testées,',reachable,'avec un élan assisté au départ.');
