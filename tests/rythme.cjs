'use strict';
// node tests/rythme.cjs [nombre de séries, de 1 à 30] [simple]
const {Elan}=require('../elan.js');
const {Univers}=require('../univers.js');
const {rng}=require('../sim.js').Patatrac;
const simple=process.argv[3]==="simple";
const count=Number(process.argv[2]??30);
if(!Number.isInteger(count)||count<1||count>30)throw Error('Choisir entre 1 et 30 séries.');
function match(i,n){
  const seed=40000+37*i,tall=i%2;
  const players=['patate','brocoli','avocat','chou'].slice(0,n).map(id=>({veg:{id}}));
  const s=new Elan({simple,W:tall?742:1344,H:tall?1040:690,uni:Univers[i%5].phys,seed,
    selection:Elan.DECKS.Destructeur,players});
  let first=0,active=0;
  while(s.phase!=='over'){
    const freeze=s.phase==='freeze',round=freeze?s.round:s.round+1;
    if(round>16)throw Error('Partie trop longue, graine '+seed);
    if(!freeze&&s.chars[0].alive)active++;
    const plans=s.chars.map(c=>s.think(c.id,1,rng(seed*177+round*31+c.id*2+Number(freeze))));
    s.play(plans);
    for(let step=0;['act','after'].includes(s.phase);step++){
      if(step>=1700)throw Error('Physique bloquée, graine '+seed);
      s.step();s.events.length=0;
    }
    if(!first && s.chars.some(c=>!c.alive))first=round;
  }
  return {round:s.round,active,first};
}
function summary(games){
  const n=games.length,turns=games.map(g=>g.round).sort((a,b)=>a-b);
  const target=t=>t>=5 && t<=8;
  return {parties:n,médiane:(turns[Math.floor(n/2)]+turns[Math.floor((n-1)/2)])/2,
    '5 à 8 tours':turns.filter(target).length,'J1 actif 5 à 8 tours':games.filter(g=>target(g.active)).length,
    'KO avant T3':games.filter(g=>g.first>0 && g.first<3).length};
}
const results={},all=[];
for(const n of [2,3,4]){
  const games=Array.from({length:count*(n===4?3:1)},(_,i)=>match(i,n));
  all.push(...games);results[n]=summary(games);
}
console.table({...results,total:summary(all)});
