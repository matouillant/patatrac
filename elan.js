/* Catapulte 3.9.2. Une manche comprend un élan puis un pouvoir en plein vol.
   À l'arrêt sur image, les intentions sont facultatives. Sans survivant, un duel départage les derniers tombés.
   Fusée et Bouclier restent gratuits. Le deck est permanent, le butin violet à usage unique. */
(function (root) {
'use strict';
const P = root.Patatrac || (typeof require === 'function' ? require('./sim.js').Patatrac : null), { Sim, WEAPONS, R, DT, rng, clamp } = P;
const ELAN = 775, GEL = .72, VIES = 1;
/** Les cartes, dans l'ordre où on les découvre. or = effet de la version dorée. */
const CARTES = {
  enclume: { name: 'Enclume', fem: 1, info: 'Fracas à l’impact',      or: 'Séisme géant' },
  bombe:   { name: 'Bombe', fem: 1,   info: 'J’explose sur place',         or: 'Explosion géante' },
  fusee:   { name: 'Fusée', fem: 1,   info: 'Fonce en ligne droite',          or: 'Je traverse la terre' },
  ballon:  { name: 'Ballon',  info: 'Je plane et je refroidis',  or: 'Je lâche trois bombes' },
  ressort: { name: 'Ressort', info: 'Je rebondis au sol',         or: 'Chaque rebond explose' },
  geant:   { name: 'Géant',   info: 'Écrase les rivaux',      or: 'Je deviens énorme' },
  aimant:  { name: 'Aimant',  info: 'J’attire tout le monde', or: 'J’attire toute l’arène' },
  echange: { name: 'Échange', info: 'Échange nos places', or: 'Échange et explose' },
  bouclier:{ name: 'Bouclier', info: 'Bloque un choc', or: 'Renvoie le choc' },
  ancre:   { name: 'Ancre', fem: 1, info: 'Bloque l’échange', or: 'Fige les voisins' },
  tornade: { name: 'Tornade', fem: 1, info: 'Éjecte autour de toi', or: 'Aspire et expulse' },
  glace:   { name: 'Glaçon', info: 'Crée un sol et refroidit', or: 'Pont sur la soupe' },
  portail: { name: 'Portail', info: 'Surgit et bouscule', or: 'Laisse un passage' },
  gant:    { name: 'Gant', info: 'Frappe devant toi', or: 'Double frappe' },
  retour:  { name: 'Boomerang', info: 'Reviens au départ', or: 'Percute au retour' },
  essaim:  { name: 'Essaim', info: 'Pique une cible', or: 'Pique deux cibles' },
  ricochet:{name:'Ricochet',info:'Accélère sur trois rebonds',or:'Trois rebonds surpuissants'},
  piment:{name:'Piment',info:'Charge ta prochaine collision',or:'Collision volcanique'},
  filet:{name:'Filet',info:'Attache deux légumes',or:'Un lien plus serré'}
};
const KINDS = Object.keys(CARTES);
const FAMILLES = ['attaque','attaque','vol','vol','vol','attaque','ruse','ruse','defense','defense','ruse','defense','vol','attaque','vol','attaque','vol','attaque','ruse'];
const CONTRES = { enclume:'ressort', bombe:'bouclier', fusee:'geant', ballon:'aimant', ressort:'aimant', geant:'echange', aimant:'bombe', echange:'ancre', gant:'bouclier', essaim:'bouclier', tornade:'ancre', retour:'ancre' };
KINDS.forEach((k,i) => Object.assign(CARTES[k], { famille:FAMILLES[i], contre:CONTRES[k] }));
const cooking = damage => damage < 25 ? 0 : damage < 50 ? 1 : damage < 80 ? 2 : 3;
// Seul le pouvoir joué en combat consomme de l’énergie.
const COSTS={
  fusee:0,bouclier:0,ressort:1,ballon:1,glace:1,ancre:1,
  gant:2,enclume:2,bombe:2,retour:2,aimant:2,essaim:3,ricochet:2,piment:2,filet:3,
  tornade:3,portail:3,geant:4,echange:4
};
for(const [k,cost] of Object.entries(COSTS)) CARTES[k].cost=cost;
const BASE=['fusee','bouclier'], MAX_CARDS=4, START_ENERGY=2, MAX_ENERGY=5, OFFENSE=15;
// Le tir est réservé à la formule Simple, hors collection et butin.
const SIMPLE=[...BASE,'petitpois'];
CARTES.petitpois={name:'Petit pois',info:'Tire sans changer de trajectoire',cost:0,famille:'attaque',inertia:true,
  detail:'Glisse pour tirer droit sans changer ton vol. Le pois pousse le premier rival touché. Tu peux aussi faire sauter un tonneau ou casser une barrière.'};
const DECKS={
  Destructeur:['bombe','enclume','geant','gant'],
  Stratège:['echange','aimant','portail','ancre'],
  Survivant:['ballon','ressort','portail','glace'],
  Chaos:['tornade','essaim','bombe','aimant'],
  Cascade:['ricochet','piment','filet','gant']
};
const RARES={
  apocalypse:['Apocalypse','Pluie de météores','Choisis une direction. Sept météorites s’abattent sur la zone visée. Éloigne-toi de leur point de chute.'],
  tsunami:['Tsunami','Monte la soupe','La soupe monte immédiatement de 11 % de la hauteur du terrain. La vague te projette vers le haut, pas les autres.'],
  trou:['Trou noir','Aspire puis explose','Vise le centre du vortex. Il attire tous tes rivaux pendant une seconde, puis il explose.'],
  mine:['Dynamite','Très grosse bombe','Dépose une énorme bombe dans la direction visée. Elle explose après 0,8 seconde. Tu ne crains pas son souffle.'],
  architecte:['Architecte','Plateforme et soin','Crée sous toi une plateforme permanente, retire 40 points de dégâts et te donne un bouclier.'],
  voleur:['Voleur','Vole jusqu’à 3 énergies','Vise un rival. Tu lui prends jusqu’à 3 énergies, dans la limite de ta réserve, et lui transfères jusqu’à 25 points de dégâts.'],
  inversion:['Inversion','Inverse la gravité','La gravité s’inverse pour tous tes rivaux pendant une seconde. Toi, tu gardes les pieds sur terre.'],
  demolition:['Démolisseur','Brise et éjecte','Détruis toutes les protections latérales et pousse chaque rival vers le bord le plus proche.']
};
for(const [k,[name,info,detail]] of Object.entries(RARES)) CARTES[k]={name,info,detail,cost:0,legend:true,famille:'legende'};
const LEGENDS=Object.keys(RARES);
// Les effets immédiats se déclenchent sans visée. Les effets ciblés sans propulsion conservent aussi la vitesse.
const DIRECT=['piment','bouclier','ancre','tornade','aimant','bombe','tsunami','inversion','demolition'];
const INERTIA=['piment','filet','bouclier','tornade','aimant','bombe','essaim','voleur','apocalypse','mine','trou','inversion','demolition'];
for(const k of DIRECT) CARTES[k].direct=true;
for(const k of INERTIA) CARTES[k].inertia=true;
const LOOT={
  charge:{name:'Énergie',info:'+2 énergies',color:'#37c8ff'},
  rare:{name:'Légendaire',info:'Carte gratuite à usage unique',color:'#b88aff'},
  or:{name:'Or',info:'Renforce le prochain usage d’un pouvoir',color:'#ffcd41'},
  secours:{name:'Grappin',info:'Sauve d’une chute',color:'#51edac'}
};
const ATTIRE = [340, 900], TAILLE = [1.9, 2.9], VAGUE = .11;
Object.assign(WEAPONS, {
  enclume: { name: 'Enclume', ammo: 0, r: 118, dmg: 9, push: 270, hole: 30 }, seisme: { name: 'Séisme', ammo: 0, r: 225, dmg: 15, push: 430, hole: 46 },
  dynamite: { name: 'Bombe', ammo: 0, r: 188, dmg: 11, push: 390, hole: 55 }, mega: { name: 'Mégabombe', ammo: 0, r: 255, dmg: 20, push: 620, hole: 74 },
  tnt: { name: 'Dynamite', ammo: 0, r: 240, dmg: 24, push: 600, hole: 62 }, vortex: { name: 'Trou noir', ammo: 0, r: 230, dmg: 18, push: 560, hole: 40 },
  petard: { name: 'Pétard', ammo: 0, r: 108, dmg: 11, push: 360, hole: 30 }, choc: { name: 'Choc', ammo: 0, r: 92, dmg: 7, push: 300, hole: 1 }, pas: { name: 'Pas de géant', ammo: 0, r: 105, dmg: 7, push: 280, hole: 14 }, pasor: { name: 'Pas de géant', ammo: 0, r: 165, dmg: 12, push: 400, hole: 26 }
});
const MIENS = new Set(['enclume', 'seisme', 'dynamite', 'mega', 'petard', 'choc', 'pas', 'pasor', 'tnt', 'vortex']); // n'atteignent pas leur auteur

// ---------- arènes : des îles, du vide, et la soupe dessous ----------
const ARENES = {
  plateau(s) { s.ile(.5, .64, .325, 62, 12); s.ile(.2, .4, .1, 34); s.ile(.8, .4, .1, 34); s.ile(.5, .27, .11, 34); },
  duel(s) { s.ile(.24, .62, .19, 58, 14); s.ile(.76, .62, .19, 58, 14); s.ile(.5, .43, .1, 34); s.ile(.5, .78, .115, 32); s.ile(.5, .2, .09, 30); },
  couronne(s) { s.ile(.5, .5, .13, 44); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .52; s.ile(.5 + Math.cos(a) * .35, .5 + Math.sin(a) * .27, .115, 36); } },
  marches(s) { const m = s.rand() < .5 ? 1 : -1; for (let i = 0; i < 4; i++) s.ile(.5 + m * (i - 1.5) * .24, .76 - i * .13, .125, 44); s.ile(.5 - m * .3, .3, .1, 34); s.ile(.5 + m * .34, .78, .09, 30); },
  piliers(s) { for (let i = 0; i < 4; i++) s.land(s.W * (.05 + i * .24), s.W * (.05 + i * .24 + s.between(.165, .20)), s.H * s.between(.5, .74), 10, null); s.ile(.36, .32, .1, 34); s.ile(.66, .3, .1, 34); },
  pont(s) { s.ile(.5, .66, .41, 38, 9); s.ile(.22, .42, .11, 34); s.ile(.78, .42, .11, 34); s.ile(.5, .26, .12, 34); }
};

class Elan extends Sim {
  constructor(o) {
    const d = o.uni && o.uni.decor || {}; super({ ...o, arms: [], uni: { ...o.uni, decor: { tonneaux: 2, tremplins: d.tremplins ? 2 : 1 } } });
    this.simple=!!o.simple; if(this.simple)this.nextCrate=null;
    this.elan = true; this.soupRound = 6; this.vMax = ELAN * (this.slow < 1 ? this.slow * 1.08 : 1); this.gel = GEL / this.slow; this.clock = 0; this.last = {}; this.contacts = 0; this.beat = 0;
    this.ices = []; this.gates = [];
    this.reverse=0; this.vortex=null;
    const presets=Object.values(DECKS);
    for(const c of this.chars){
      c.lives=VIES;c.damage=0;this.rest(c);
      const selection=o.decks?.[c.id] ?? (c.id===0?o.selection:null);
      const deck=Elan.valid(selection)?selection:presets[(o.seed+c.id) % presets.length];
      c.hand=(this.simple?SIMPLE:[...BASE,...deck]).map(k=>({k,or:false}));
      c.energy=this.simple?0:START_ENERGY;c.recover=0;c.still=0;c.perfects=0;c.multi=0;
    }
    this.arenaKind=o.uni?.arenaKind;
    if(this.lesson===1){this.props=[];this.nextCrate=null;}
    this.links=[];this.soup0=this.soup; this.duel=false;this.fracture=null;
    this.placeRings();
  }
  // Flux séparé pour que le placement ne modifie ni les caisses ni le relief.
  placeRings(){
    this.rings=[]; this.routes=[]; this.ices=this.freshIce(); this.gates=[];
    for(const c of this.chars) c.ring=-1;
    if(this.simple || this.lesson || this.duel || !this.arenaKind || this.soup<140)return;
    const random=rng(this.seed ^ Math.imul(this.round+1,0x4ab79));
    const live=this.chars.filter(c=>c.alive),hero=live[0];
    if(!hero)return;
    const clear=(x,y)=>x>52 && x<this.W-52 && y>62 && y<this.soup-60 &&
      !this.solid(x,y) && !this.touch(x,y,R) && !this.touch(x,y,44) &&
      live.every(o=>Math.hypot(x-o.x,y-o.y)>106) &&
      this.rings.every(o=>Math.hypot(x-o.x,y-o.y)>Math.min(245,this.W*.34)) &&
      this.props.concat(this.crates,this.nextCrate||[]).every(o=>Math.hypot(x-o.x,y-o.y)>76);
    // Échantillonner des trajectoires réelles afin d'éviter les cibles inaccessibles.
    for(let i=0;i<2;i++){
      const origin=i?this.rings[0]:hero;
      if(!origin) break;
      const from=i?live.reduce((a,b)=>Math.abs(a.x-origin.x)>Math.abs(b.x-origin.x)?a:b):hero;
      const sign=from.x<this.W/2?1:-1;
      let best,score=-Infinity;
      for(let j=0;j<36;j++){
        const angle=(.12+random()*.81)*Math.PI,speed=(.45+random()*.52)*this.vMax;
        const v={x:sign*Math.cos(angle)*speed,y:-Math.sin(angle)*speed};
        const b={x:from.x,y:from.y,hops:0};
        this.leave(b,v);
        const steps=Math.floor((18+random()*19)/this.slow);
        for(let t=0;t<steps;t++){b.vx*=this.airDrag;this.stepBody(b);}
        const {x,y}=b;
        if(!clear(x,y))continue;
        const value=(i?Math.abs(x-origin.x)/this.W:1-Math.abs(x/this.W-.5))+.3*random();
        if(value>score){best={x,y,from:from.id,v};score=value;}
      }
      if(!best)for(let j=0;j<72;j++){
        const x=55+random()*(this.W-110),y=64+random()*(this.soup-130);
        if(clear(x,y)){best={x,y};break;}
      }
      if(best)this.rings.push({...best,dir:best.x<this.W/2?1:-1});
    }
    if(this.arenaKind==='lune' && this.rings.length<2)this.rings=[];
    for(const c of live)this.routes[c.id]=this.rings.map((ring,i)=>this.ringRoute(c,ring,i));
  }
  ringRoute(c,ring,index){
    const hits=v=>this.path(c,{v},this.gel*this.slow).ring===index;
    if(ring.from===c.id && hits(ring.v))return ring.v;
    for(const t of [26,35,19,41,13,30,22,38]){
      const dt=Math.round(t/this.slow)*DT;
      const v={x:(ring.x-c.x)/dt,y:(ring.y-c.y+1)/dt-this.G*(dt+DT)*.5};
      const speed=Math.hypot(v.x,v.y);
      if(speed<=this.vMax && speed>=this.vMax*.12 && hits(v))return v;
    }
    return null;
  }
  crossRing(c,ghost){
    if(c.ring>=0 || c.drill>0 || c.fly || c.anchor>0 || c.frozen>0)return;
    for(let i=0;i<this.rings.length;i++){
      const r=this.rings[i];
      if((c.x-r.x)**2+(c.y-r.y)**2>42**2)continue;
      c.ring=i;
      const kind=this.arenaKind;
      let gain=0;
      if(kind==='potager'){
        gain=Math.min(18,c.damage);
        if(gain>0)c.damage-=gain;
        else c.shield=Math.max(1,c.shield);
      }else if(kind==='bonbons'){
        gain=Math.min(1,MAX_ENERGY-c.energy);c.energy+=gain;
      }else{
        c.ground=false; c.rub=0;
        if(kind==='lune'){
          const exit=this.rings[1-i];
          c.x=exit.x;c.y=exit.y;
        }else if(kind==='volcan'){
          c.vy=-Math.min(780,Math.sqrt(2*this.G*Math.max(70,c.y-48)));
          c.vx*=.66;
        }else if(kind==='banquise'){
          c.vx=r.dir*740; c.vy=clamp(c.vy-140,-390,-95);
        }
      }
      if(!ghost)this.events.push({t:'ring',kind,id:c.id,i,x:r.x,y:r.y,gain});
      break;
    }
  }
  /** Un glaçon normal tient encore le tour suivant. */
  freshIce(){return this.ices.filter(f=>(f.permanent || f.until>this.round) && f.y<this.soup);}
  /** Retire des points de dégâts. */
  chill(c,n){
    const gain=Math.min(n,c.damage);
    if(gain<=0)return;
    c.damage-=gain;
    this.events.push({t:'cool',id:c.id,gain,x:c.x,y:c.y});
  }
  /** Dore une carte au hasard : récompense d'un K.O. */
  gild(id){
    const c=this.chars[id], eligible=c.alive?c.hand.filter(q=>!q.or && !q.once):[];
    if(!eligible.length)return;
    const q=eligible[Math.floor(this.rand()*eligible.length)];
    q.or=true;
    this.events.push({t:'gild',id,k:q.k,x:c.x,y:c.y});
  }
  static valid(keys){
    return Array.isArray(keys) && keys.length<=MAX_CARDS && new Set(keys).size===keys.length &&
      keys.every(k=>KINDS.includes(k) && !BASE.includes(k));
  }
  static cost(q){return q ? CARTES[q.k].cost : Infinity;}
  static usable(c,i){
    return Number.isInteger(i) && i>=0 && i<c.hand.length && Elan.cost(c.hand[i])<=c.energy && !(c.recover && c.hand[i].k==='bouclier') && !(c.spice && c.hand[i].k==='piment');
  }
  static choices(c){return c.hand.map((q,i)=>i).filter(i=>Elan.usable(c,i));}
  ile(x, y, w, under, amp = 7) { w = Math.min(.475,w*1.34); const j = () => (this.rand() - .5) * .05, cx = clamp(x + j(), w + .015, .985 - w) * this.W; this.land(cx - w * this.W, cx + w * this.W, (y + j()) * this.H, amp, under * this.between(.85, 1.2)); }
  makeLevel(n) {
    if(this.lesson===1 && n===2){
      this.layout='jardin';this.cuts=[];
      this.land(this.W*.07,this.W*.93,this.H*.58,4,66);
      this.land(this.W*.02,this.W*.98,this.soup-57,4,21);
      return [-1,1].map(side=>{
        const x=Math.round(this.W/2+side*134);
        let y=40;while(y<this.soup && !this.touch(x,y+1,R))y++;
        return {x,y};
      });
    }
    if (this.menu) return super.makeLevel(n); const names = Object.keys(ARENES).filter(k => !this.avoid.includes(k)); let best = null;
    for (let t = 0; t < 12; t++) {
      this.mask.fill(0); this.lands = []; this.cuts = []; if (t % 4 === 0) this.layout = names[Math.floor(this.rand() * names.length)]; ARENES[this.layout](this);
      // Une dernière ligne de terre destructible que la soupe finit par avaler.
      const shelf=this.soup-58;
      if(this.layout!=='piliers'){
        const gap=8;
        for(const [x0,x1] of [[0,.32],[.32,.68],[.68,1]])
          this.land(x0*this.W+gap/2,x1*this.W-gap/2,shelf,5,21);
      }
      if(n===2){
        for(const x of [.1,.9])this.land((x-.095)*this.W,(x+.095)*this.W,this.soup-70,6,25);
      }
      // Les départs en hauteur dégagent le saut collectif. En duel, garder aussi les abris bas.
      const spots = (n>2 && this.spawns(n,125)) || this.spawns(n);
      if(!spots)continue;
      let d = 1e9; spots.forEach((a, i) => spots.slice(i + 1).forEach(b => d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y)))); if (!best || d > best.d) best = { d, spots, mask: this.mask.slice(), lands: this.lands, cuts: this.cuts, layout: this.layout }; if (d > 190) break;
    }
    Object.assign(this, { mask: best.mask, lands: best.lands, cuts: best.cuts, layout: best.layout });
    // Les passerelles de secours ne doivent jamais devenir des départs coincés entre deux piliers.
    if(this.layout==='piliers'){
      const main=this.rand;
      this.rand=rng(this.seed ^ 0x71ed);
      for(const x of [.055,.945,.255,.495,.735])this.land((x-.079)*this.W,(x+.079)*this.W,this.soup-58,4,16);
      this.rand=main;
    }
    return best.spots;
  }
  rest(c) { Object.assign(c, { chain:null,ric:0,ricUntil:0,crushed:false,punched:null,countered:false,shield:0, anchor:0, frozen:0, whirl:0, boomer:null, punch:0, bees:[], slideT:0, gateLock:0, anvil: 0, drill: 0, boing: 0, ux: 0, uy: 0, hook: null, hops: 0, fly: null, dash: 0, big: 1, bigT: 0, bal: 0, glide: false, eggs: 0, mag: 0, pull: 0, or: false, k: '', tic: 0 }); }
  // En duel, la première chute met fin à toute la partie. Freiner les longs vols au début.
  get airDrag(){
    const turn=this.round+(this.phase==='plan'?1:0);
    if(!this.duel && turn<=2)return this.W<900?.94:.954;
    if(!this.duel && this.chars.length===2 && turn<5)return this.W<900?.949:.961;
    return this.W<900?.972:.983;
  }
  riseAt(turn) { return Math.round(this.H * (this.duel?.13:turn<6?.06:turn<7?.10:turn<8?.18:.29)); }
  get rise() { return this.riseAt(this.round); }
  /** Niveau de la soupe à la fin du tour en cours. La ligne rouge l'annonce, élan et pouvoir compris. */
  get nextSoup() {
    const turn=this.round+(this.phase==='plan'?1:0);
    return turn>=this.soupRound-1 ? this.soup-this.riseAt(turn) : this.soup;
  }

  // Un seul emplacement de butin. Un second exemplaire donne de l'énergie sans écraser le premier.
  collect(c,box){
    const kind=box.kind, before=c.energy;
    let card,armed=false;
    if(kind==='secours' && !c.rescue){c.rescue=armed=true;}
    else if(kind==='rare' && !c.hand.some(q=>q.once)){
      card=box.card;
      c.hand.push({k:card,or:false,once:true});
    }else if(kind==='or' && c.hand.some(q=>!q.or && !q.once)){
      const eligible=c.hand.filter(q=>!q.or && !q.once);
      const q=eligible[Math.floor(this.rand()*eligible.length)];
      q.or=true;card=q.k;
    }else c.energy=Math.min(MAX_ENERGY,c.energy+2);
    this.events.push({t:'pick',id:c.id,kind,card,armed,gain:c.energy-before,x:box.x,y:box.y});
  }
  // Une caisse violette tombe au quatrième tour même si le terrain est encombré.
  planCrate(){
    if(this.simple||this.duel||this.lesson===1)return;
    super.planCrate();
    const special=this.round===3 && !this.lesson;
    if(!this.nextCrate && special)this.nextCrate={x:this.W/2,y:this.nextSoup-85};
    if(!this.nextCrate)return;
    const r=this.rand(), kind=this.lesson?'charge':special?'rare':r<.3?'charge':r<.6?'rare':r<.85?'or':'secours';
    if(kind==='or'||kind==='rare'){
      const risky=this.surfaces().filter(o=>o.sky && o.y<this.nextSoup-35 &&
        this.chars.every(c=>!c.alive||Math.hypot(c.x-o.x,c.y-o.y)>95) &&
        this.crates.every(k=>Math.abs(k.x-o.x)>60));
      const risk=q=>q.y*.38-Math.abs(q.x-this.W*.5);
      if(risky.length){
        const {x,y}=risky.reduce((a,b)=>risk(a)>risk(b)?a:b);
        this.nextCrate={x,y};
      }
    }
    this.nextCrate.kind=kind;
    if(kind==='rare')this.nextCrate.card=LEGENDS[Math.floor(this.rand()*LEGENDS.length)];
  }
  stepCrates(){
    for(const k of this.crates){
      if(!k.vx && !k.vy)continue;
      k.vx*=.96;k.vy=Math.min(440,k.vy+this.G*DT);
      const n=Math.ceil(Math.hypot(k.vx,k.vy)*DT/3)||1;
      for(let i=0;i<n;i++){
        const x=k.x+k.vx*DT/n,y=k.y+k.vy*DT/n;
        if(x<15||x>this.W-15||this.touch(x,k.y,14))k.vx*=-.4;
        else k.x=x;
        if(this.touch(k.x,y,14)){
          if(k.vy>0){k.vy=k.vx=0;break;}
          k.vy=0;
        }else k.y=y;
      }
      // Le moteur commun assure le ramassage, même pendant le vol.
      k.moving=!!(k.vx||k.vy);
    }
    super.stepCrates();
  }
  targetPoint(c,u,d=210){
    return {x:clamp(c.x+u.x*d,24,this.W-24),y:clamp(c.y+u.y*d,35,this.soup-34)};
  }
  platform(c,u){
    return {x:clamp(c.x+u.x*78,108,this.W-108),y:Math.min(c.y+R+23,this.soup-15),w:108,permanent:true};
  }
  legend(c,k,u,ghost){
    const target=this.targetPoint(c,u);
    if(!CARTES[k].inertia && !CARTES[k].direct){c.vx=u.x*245;c.vy=u.y*245;}
    if(k==='architecte'){
      const floor=this.platform(c,u);
      if(ghost)c.previewIce=floor;else this.ices.push(floor);
      c.vy=0;
    }
    if(ghost){
      if(k==='demolition')c.previewBroken=15;
      if(k==='tsunami'){c.y=Math.min(c.y,this.soup-Math.round(this.H*VAGUE)-40);c.vy=-560*this.slow;}
      return;
    }
    switch(k){
      case 'apocalypse':
        for(let i=-3;i<=3;i++)this.projs.push({w:'meteore',owner:c.id,x:clamp(target.x+i*72,20,this.W-20),y:-35-45*Math.abs(i),vx:0,vy:720,age:0,r:14});
        break;
      case 'tsunami':
        this.soup-=Math.round(this.H*VAGUE);c.y=Math.min(c.y,this.soup-40);c.vy=-560*this.slow;this.events.push({t:'rise'});this.checkSoup();break;
      case 'trou':this.vortex={...target,t:1,owner:c.id};break;
      case 'mine':
        this.projs.push({w:'tnt',owner:c.id,...this.targetPoint(c,u,145),vx:0,vy:0,r:10,age:0,stuck:true});break;
      case 'voleur':{
        const o=this.prey(c,u);if(!o)break;
        const n=Math.min(3,o.energy,MAX_ENERGY-c.energy), heat=Math.min(25,c.damage);
        c.energy+=n;o.energy-=n;
        c.damage-=heat;if(heat)this.hurt(o,heat,c.id);
        this.events.push({t:'steal',id:c.id,to:o.id,gain:n,x:o.x,y:o.y});
        break;
      }
      case 'inversion':this.reverse=1;this.reverseBy=c.id;break;
      case 'architecte':this.chill(c,40);c.shield=1;break;
      case 'demolition':
        this.breakRails(15);
        for(const o of this.near(c,Infinity))this.hitPower(c,o,o.x<this.W/2?-1:1,-.15,560,12);
        break;
    }
  }

  // ---------- déroulement ----------
  /** plans[i] = { v } au premier temps (élan), { i, u } au second (case de la main et direction, vecteur unité). null = ne rien faire. */
  play(plans) {
    if (this.phase === 'freeze') {
      this.beat = 2; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 2 });
      // Réserver l'énergie de tous avant de résoudre le vol ou une contre-attaque.
      const go=[];
      for(const c of this.chars){
        const p=plans[c.id];
        if(!c.alive || c.fly || !p?.u || !Elan.usable(c,p.i))continue;
        const q=c.hand[p.i];
        c.energy-=Elan.cost(q);
        if(q.k==='bouclier')c.recover=2;
        go.push([c,{k:q.k,or:q.or,u:p.u}]);
        if(q.once)c.hand.splice(p.i,1);else q.or=false;
      }
      const order={ancre:0,bouclier:0,echange:1,gant:3,bombe:4,tsunami:5};
      go.sort((a,b)=>(order[a[1].k]??2)-(order[b[1].k]??2));
      for(const [c,p] of go)if(c.alive && !c.fly)this.unleash(c,p);
      return;
    }
    this.links=[];this.reverse=0;this.vortex=null;
    this.ices=this.freshIce(); this.gates = []; this.round++; this.log[this.round] = []; this.beat = 1; this.phase = 'act'; this.t = 0; this.events.push({ t: 'beat', n: 1 });
    if (this.nextCrate) { const k = this.nextCrate; this.nextCrate = null; this.crates.push({ ...k, y: Math.max(-30,k.y-310), ground:false }); }
    // Annoncer la prochaine livraison pendant la manche, avant les pouvoirs.
    if(!this.essai && !this.duel && (this.round===3 || this.crates.length<2))this.planCrate();
    for (const c of this.chars) { c.lastHit = -1;c.scored=false;c.turnDamage=0;c.hits=0;c.streakTotal=0;c.comboAt=-10;
      this.rest(c); const p = c.alive && plans[c.id];
      c.still=p?.v && Math.hypot(p.v.x,p.v.y)>90 ? 0 : c.still+1;
       if (!p || !p.v) continue; const z = Math.hypot(p.v.x, p.v.y) || 1, k = Math.min(1, this.vMax / z); this.leave(c, { x: p.v.x * k, y: p.v.y * k }); this.events.push({ t: 'jump', id: c.id, m: 'saut', ok: true, x: c.x, y: c.y }); }
  }
  /** Le rival le plus proche de la direction visée : il y en a toujours un. */
  prey(c, u) { let best = null, bs = 1e9; for (const o of this.chars) { if (o.id === c.id || !o.alive || o.fly) continue; const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1, s = (1 - (dx * u.x + dy * u.y) / d) * 900 + d * .15; if (s < bs) { bs = s; best = o; } } return best; }
  unleash(c, { k, or = false, u = { x: 0, y: -1 } }, ghost) {
    const w = this.slow*(this.W<900?.78:.90), go = v => { c.vx = u.x * v * w; c.vy = u.y * v * w; }; if(!CARTES[k].inertia){c.ground=false;c.rub=0;if(k!=='gant')c.y-=1;} c.ux = u.x; c.uy = u.y; c.or = or; c.k = k;
    if (!ghost) this.events.push({ t: 'power', id: c.id, k, or, x: c.x, y: c.y, u });
    if(CARTES[k].legend)return this.legend(c,k,u,ghost);
    if(k==='piment'){c.spice=or?2:1;}
    else if(k==='ricochet'){c.ric=3;c.ricUntil=2.2;go(785);}
    else if(k==='filet'){
      if(!ghost){
        const link=this.tie(c,u,or);
        if(link)this.links.push(link);
      }
    }
    else if(k==='petitpois'){
      if(!ghost)this.projs.push(this.pea(c,u));
    }
    else if (k === 'bouclier') { c.shield=or?2:1; }
    else if (k === 'ancre') {
      c.anchor=14; c.vx=c.vy=0;
      if (or && !ghost) for(const o of this.near(c,200)) o.frozen=.85;
    }
    else if (k === 'tornade') { c.whirl=or?.65:.32; }
    else if (k === 'glace') {
      const ice=this.iceAt(c,u,or); c.slideT=1.2;
      if (!ghost){ this.ices.push(ice); this.chill(c,or?40:25); } else c.previewIce=ice;
      c.vx=u.x*245; c.vy=0;
    }
    else if (k === 'portail') {
      const dest=this.exitAt(c,u);
      if (!ghost) {
        if (or) this.gates.push({x:c.x,y:c.y,...dest,owner:c.id});
        this.events.push({t:'warp',id:c.id,x:c.x,y:c.y,...dest});
      }
      c.x=dest.x1; c.y=dest.y1; go(120);
      if(!ghost)for(const o of this.near(c,165)){
        const {dx,dy}=Sim.impact(o.x-c.x,o.y-c.y);
        this.hitPower(c,o,dx,dy,440,10);
      }
    }
    else if (k === 'gant') { go(520); c.punch=or?.25:0; if(!ghost) this.box(c); }
    else if (k === 'retour') { c.boomer={x:c.x,y:c.y,t:0}; go(800); }
    else if (k === 'essaim') {
      if (!ghost) {
        const targets=this.targets(c,u,or);
        c.bees=targets.map(o=>({x:c.x,y:c.y,id:o.id,t:1.55}));
      }

    }
    else if (k === 'enclume') { c.anvil = 1; go(1000); }
    else if (k === 'fusee') { if (or) { c.drill = .62; c.vx = u.x * 1050; c.vy = u.y * 1050; } else { c.dash = .35; go(960); } }
    else if (k === 'bombe') { if (!ghost) this.explode(or ? 'mega' : 'dynamite', c.x, c.y, c.id); }
    else if (k === 'ballon') { if(!ghost)this.chill(c,or?30:18); c.bal = 1.35; c.shield=Math.max(1,c.shield); c.glide = true; c.eggs = or ? 3 : 0; c.vx *= .3; c.vy = Math.min(c.vy * .3, -120 * w); }
    else if (k === 'ressort') { c.boing = or ? 2 : 1.6; go(880); }
    else if (k === 'geant') { c.big = TAILLE[+or]; c.bigT = 2; go(700); }
    else if (k === 'aimant') { c.mag = .7; c.took = 0; c.pull = ATTIRE[+or]; }
    else if (k === 'echange' && !ghost) {
      const o = this.prey(c, u); if(!o)return; if(this.block(o,c.id))return; const a = { x: c.x, y: c.y + 1, vx: c.vx, vy: c.vy, ground: false }, b = { x: o.x, y: o.y, vx: 0, vy: 0, ground: o.ground }; Object.assign(c, b); Object.assign(o, a); o.rub = 0; o.lastHit = c.id;
      this.events.push({ t: 'swap', by: c.id, to: o.id, x: a.x, y: a.y, x1: b.x, y1: b.y }); if (or) this.explode('petard', o.x + (o.x < this.W / 2 ? 30 : -30), o.y - 12, c.id); // la bombe le pousse vers le bord
    }
  }
  near(c,r) { return this.chars.filter(o=>o!==c && o.id!==c.id && o.alive && !o.fly && Math.hypot(o.x-c.x,o.y-c.y)<=r); }
  targets(c,u,or) {
    const first=this.prey(c,u);
    if (!first) return [];
    return or ? [first,...this.near(c,Infinity).filter(o=>o!==first).slice(0,1)] : [first];
  }
  iceAt(c,u,or) {
    const w=or?180:88;
    return {x:clamp(c.x+u.x*55,w,this.W-w),y:Math.min(this.nextSoup-18,c.y+R+28),w,until:this.round+1};
  }
  exitAt(c,u) {
    for(let d=285;d>30;d-=10){
      const x1=clamp(c.x+u.x*d,R,this.W-R),y1=clamp(c.y+u.y*d,10,this.soup-25);
      if(!this.solid(x1,y1) && !this.touch(x1,y1,R)) return {x1,y1};
    }
    return {x1:c.x,y1:c.y};
  }
  // La fracture est annoncée pendant un tour entier, y compris pendant la visée.
  warnRock(){
    this.fracture=null;
    if(this.duel || this.lesson===1 || this.round<2)return;
    // Deux élans passés : prévenir pendant un tour avant de retirer l'appui.
    const camper=this.chars.filter(c=>c.alive && c.ground && c.still>=2)
      .sort((a,b)=>b.still-a.still || a.y-b.y)[0];
    if(camper){
      const x0=Math.max(0,Math.floor(camper.x)-64),x1=Math.min(this.W,x0+128);
      const top=[],bot=[],foot=Math.round(camper.y+R);
      for(let x=x0;x<x1;x++){
        let y=foot-18;
        while(y<foot+18 && !this.solid(x,y))y++;
        top.push(y);
        while(y<this.H && y<foot+110 && this.solid(x,y))y++;
        bot.push(y);
      }
      this.fracture={x0,x1,y0:Math.min(...top),y1:Math.max(...bot),top,bot,camper:camper.id};
      return;
    }
    const islands=this.lands.filter(l=>l.isle && l.y<this.soup-80 && l.x1-l.x0>95);
    if(!islands.length)return;
    const offset=(this.seed+this.round)%islands.length;
    for(let i=0;i<islands.length;i++){
      const l=islands[(offset+i)%islands.length],w=l.x1-l.x0;
      const span=Math.min(w,85+this.round*15+Math.max(0,this.round-4)*23);
      const x0=Math.round(l.x0+(w-span)*(((this.seed+this.round*3)%7)/6)),x1=x0+span;
      const tops=l.top.slice(x0-l.x0,x1-l.x0),bots=l.bot.slice(x0-l.x0,x1-l.x0);
      if(!tops.some((y,j)=>this.solid(x0+j,y+7)))continue;
      this.fracture={x0,x1,y0:Math.min(...tops),y1:Math.max(...bots),top:tops,bot:bots};
      return;
    }
  }
  collapse(owner=-1){
    const f=this.fracture;if(!f)return;
    this.fracture=null;
    this.carveRect(f.x0,f.y0,f.x1,f.y1);
    for(const c of this.chars)if(c.alive && c.x>=f.x0 && c.x<f.x1 &&
      Math.abs(c.y+R-f.top[Math.floor(c.x-f.x0)])<15 && owner>=0 && owner!==c.id)c.lastHit=owner;
    this.events.push({t:'collapse',...f,owner,x:(f.x0+f.x1)/2,y:f.y0});
  }
  counter(c,owner){
    if(c.countered || this.beat!==2 || !this.chars[owner] || owner===c.id ||
       !['ancre','bouclier'].includes(c.k))return;
    c.countered=true;
    const gain=Number(c.k==='ancre' && c.energy<MAX_ENERGY);
    c.energy+=gain;
    this.events.push({t:'counter',id:c.id,x:c.x,y:c.y,gain});
  }
  combo(name,c,other){
    this.events.push({t:'combo',id:c.id,name,x:other.x,y:other.y});
  }
  // À deux, le lanceur est le second bout du filet.
  tie(c,u,or){
    const a=this.prey(c,u);if(!a)return null;
    const b=this.near(c,Infinity).filter(o=>o!==a)
      .sort((v,w)=>Math.hypot(v.x-a.x,v.y-a.y)-Math.hypot(w.x-a.x,w.y-a.y))[0]||c;
    return {a:a.id,b:b.id,by:c.id,len:Math.max(60,Math.min(or?115:190,Math.hypot(a.x-b.x,a.y-b.y))),or};
  }
  tension(){
    this.links=this.links.filter(l=>{
      const a=this.chars[l.a],b=this.chars[l.b];
      if(!a.alive||!b.alive||a.fly||b.fly)return false;
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(d<=l.len)return true;
      if(!l.taut && d>l.len+35){
        l.taut=true;
        const owner=this.chars[l.by];
        for(const target of [a,b])if(target!==owner && !this.block(target,l.by))this.hurt(target,9,l.by);
        this.combo('Filet tendu',owner,a);
      }
      const x=dx/d,y=dy/d,away=(b.vx-a.vx)*x+(b.vy-a.vy)*y;
      const v=clamp((d-l.len)*(l.or?1.7:1.05)+away*.16,0,120);
      if(v<2)return true;
      for(const [o,k] of [[a,1],[b,-1]]){
        if(o.anchor>0 || o.frozen>0)continue;
        if(o.shield && o.id!==l.by){this.block(o,l.by);return false;}
        o.ground=false;o.vx+=k*v*x;o.vy+=k*v*y;
        if(o.id!==l.by && v>16)o.lastHit=l.by;
      }
      return true;
    });
  }
  magnets(c){
    for(const k of this.crates){
      const dx=c.x-k.x,dy=c.y-k.y,d=Math.hypot(dx,dy)||1;
      if(d<c.pull){k.ground=false;k.vx=dx/d*560;k.vy=dy/d*560-this.G*DT;}
    }
    for(const o of this.props){
      if(o.k!=='tonneau'||o.fuse)continue;
      const dx=c.x-o.x,dy=c.y-o.y,d=Math.hypot(dx,dy);
      if(d>c.pull)continue;
      if(d<58){
        o.fuse=.22;o.by=c.id;this.combo('Baril aimanté',c,o);
        continue;
      }
      o.x+=dx/d*480*DT;o.y+=dy/d*480*DT;o.ground=false;o.v=-120;
    }
  }
  wallHit(b){
    const h=b.punched;
    if(!h || this.clock>h.until)return;
    b.punched=null;
    this.hurt(b,16,h.by);
    this.combo('Coup de mur',this.chars[h.by],b);
  }
  rails(b,prevX){
    const vx=b.vx;
    super.rails(b,prevX);
    if(b.ric && vx*b.vx<0)this.rebound(b,Math.hypot(vx,b.vy));
    if(b.id!==undefined && b.punched && vx*b.vx<0)this.wallHit(b);
  }
  rebound(b,speed){
    const m=Math.hypot(b.vx,b.vy)||1;
    const k=Math.min(1400,Math.max(410,speed)*(b.or?1.39:1.2))/m;
    b.vx*=k;b.vy*=k;b.ground=false;b.ric--;
    if(b.id!==undefined)this.events.push({t:'bounce',x:b.x,y:b.y});
  }
  block(c,owner) {
    if(c.anchor>0 || c.frozen>0){if(c.anchor>0)this.counter(c,owner);return true;}
    if(!c.shield) return false;
    const back=this.chars[owner];
    if(back && back!==c && back.alive && !back.fly && !back.shield && !back.frozen && !(back.anchor>0) &&
       (c.shield===2 || (c.k==='bouclier' && Math.hypot(back.x-c.x,back.y-c.y)<96))){
      const k=this.impulse(back);
      const {dx,dy}=Sim.impact(back.x-c.x,back.y-c.y);
      const speed=(c.shield===2?750:370)*k;
      back.vx=dx*speed;back.vy=dy*speed;back.ground=false;
      if(c.shield===2)this.hurt(back,14,c.id);
    }
    this.counter(c,owner);c.shield=0; if(!c.countered)this.events.push({t:'parade',id:c.id,x:c.x,y:c.y}); return true;
  }
  // Le gant balaie un couloir. L'écart entre l'axe du coup et le centre
  // détermine le côté touché sur le cercle, même sur une cible immobile.
  glove(c,o,u){
    const x=o.x-c.x,y=o.y-c.y,along=x*u.x+y*u.y;
    const side=y*u.x-x*u.y,width=R*(o.big||1)+36;
    if(along<=0 || Math.abs(side)>width || Math.hypot(x,y)>180)return null;
    // Même test de visibilité pour le viseur et la frappe réelle.
    const d=Math.hypot(x,y);
    for(let i=R-1;i<d-R+1;i++)if(this.solid(c.x+x*i/d,c.y+y*i/d))return null;
    const edge=Math.abs(side)/width,perfect=edge>=.52 && edge<=.69;
    const offset=clamp(side/width,-.92,.92),front=Math.sqrt(1-offset*offset);
    // Amortir le bord du gant pour éviter le passage brutal du plein coup au raté.
    const strength=perfect?1.2:1-.58*clamp((edge-.76)/.24,0,1);
    return {dx:u.x*front-u.y*offset,dy:u.y*front+u.x*offset,perfect,strength};
  }
  hitPower(c,o,dx,dy,power,damage,perfect=false) {
    if(this.block(o,c.id)) return;
    if(c.k==='gant'){
      o.punched={by:c.id,until:this.clock+.85};
      const name=dy<-.22?'Uppercut':dy>.22?'Smash':'Direct';
      if(perfect)c.perfects++;
      this.events.push({t:'technique',name,perfect,id:c.id,to:o.id,x:o.x,y:o.y});
    }
    const v=power*this.impulse(o)*this.slow;
    o.ground=false; o.rub=0; o.glide=false; o.mag=0; o.vx+=dx*v; o.vy+=dy*v;
    this.hurt(o,damage,c.id);
    this.events.push({t:'smash',by:c.id,to:o.id,x:o.x-dx*R,y:o.y-dy*R,v:power});
  }
  box(c) {
    for(const o of this.near(c,180)){
      const hit=this.glove(c,o,{x:c.ux,y:c.uy});
      if(hit)this.hitPower(c,o,hit.dx,hit.dy,660*hit.strength,15,hit.perfect);
    }
  }
  powers(c,ghost) {
    if(c.anchor>0 || c.frozen>0) {
      c.anchor-=DT; c.frozen-=DT; c.vx=c.vy=0; return true;
    }
    if(!ghost) {
      if(c.punch>0 && (c.punch-=DT)<=0) this.box(c);
      if(c.whirl>0){
        c.whirl-=DT;
        for(const o of this.near(c,c.or?340:235)){
          const d=Math.hypot(o.x-c.x,o.y-c.y)||1, x=(o.x-c.x)/d,y=(o.y-c.y)/d;
          if(c.whirl<=0) this.hitPower(c,o,x,y,c.or?720:530,12);
          else if(o.anchor<=0 && d>68){ const v=c.or?350:215; o.ground=false; o.vx=-x*v; o.vy=-y*v; }
        }
      }
      for(const b of c.bees){
        const o=this.chars[b.id]; b.t-=DT;
        if(!o.alive || o.fly){b.t=0;continue;}
        const d=Math.hypot(o.x-b.x,o.y-b.y)||1, x=(o.x-b.x)/d,y=(o.y-b.y)/d;
        if(d<32){const {dx,dy}=Sim.impact(o.x-b.x,o.y-b.y);const exposed=!o.shield && !o.anchor && !o.frozen;
          this.hitPower(c,o,dx,dy,340,15);
          if(exposed && o.energy && c.energy<MAX_ENERGY){o.energy--;c.energy++;this.combo('Piqûre · +1 ϟ',c,o);}
          b.t=0;}
        else { b.x+=x*DT*870; b.y+=y*DT*870; }
      }
      if(c.bees.length) c.bees=c.bees.filter(b=>b.t>0);
      if(!c.gateLock) for(const g of this.gates) if(g.owner!==c.id && Math.hypot(c.x-g.x,c.y-g.y)<39){
        c.x=g.x1; c.y=g.y1; c.gateLock=1; c.ground=false; break;
      }
    }
    const a=c.boomer;
    if(a){
      a.t+=DT;
      if(a.t>.35) {
        const dx=a.x-c.x, dy=a.y-c.y, d=Math.hypot(dx,dy)||1;
        if(d<16 || a.t>1.3){if(d<16 && !ghost){this.chill(c,12);this.combo('Retour propre',c,c);}c.boomer=null;c.vx=c.vy=0;}
        else { c.ground=false; c.vx=dx/d*860; c.vy=dy/d*860-this.G*DT; }
      }
    }
    return false;
  }
  /** Avance un corps avec son pouvoir. ghost = prévision, sans toucher au monde. */
  drive(c, ghost) {
    c.hit = 0;
    if(c.fly)return this.retrieve(c);
    if(this.powers(c,ghost)) return;
    const hole=c.previewHole||this.vortex;
    if(hole?.t>0 && hole.owner!==c.id && c.anchor<=0){
      const dx=hole.x-c.x,dy=hole.y-c.y,d=Math.hypot(dx,dy)||1;
      c.ground=false;c.vx+=(dx/d*480-c.vx)*.19;c.vy+=(dy/d*480-c.vy)*.19-this.G*DT;
      if(c.previewHole)hole.t-=DT;
    }
    if(this.reverse>0 && this.reverseBy!==c.id){
      c.ground=false;c.vy-=2*this.G*DT;
    }
    const prev=c.y;
    if (c.dash > 0) { c.dash -= DT; c.vy -= this.G * DT * .9; if (c.dash <= 0) { c.vx *= .52; c.vy *= .65; } }
    if (c.anvil) c.vy += this.G * 1.1 * DT;
    if (c.bigT > 0) { c.vy += this.G * .5 * DT; if ((c.bigT -= DT) <= 0) c.big = 1; }
    if (c.glide) { const f = Math.min(1, DT * 5); c.bal -= DT; c.vy -= this.G * DT; if (c.bal > 0) { c.vx += (c.ux * 445 - c.vx) * f; c.vy += ((-250 + c.uy * 130) * this.slow - c.vy) * f; } else { c.vx += (c.ux * 210 - c.vx) * f * .5; c.vy += (285 * this.slow - c.vy) * f * .6; } if (c.eggs && c.bal < .3 * c.eggs + .1) { c.eggs--; if (!ghost) this.projs.push({ w: 'petard', x: c.x, y: c.y + 22, vx: c.vx * .4, vy: 60, r: 8, age: 0, owner: c.id }); } if (c.ground) c.glide = false; }
    if (c.mag > 0) { c.mag -= DT; if(!ghost)this.magnets(c); if (!ghost) for (const o of this.chars) { if (o === c || !o.alive || o.fly) continue; const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy) || 1; if (d > c.pull || o.anchor>0) continue; o.boing=0; o.glide=false; const f = Math.min(1, DT * 7), v = (430 + d * .5) * this.slow * (.8 + .2 * this.impulse(o)); if (d > 2 * R + 12) { o.vx += (dx / d * v - o.vx) * f; o.vy += (dy / d * v - o.vy) * f - this.G * DT * .8; } if (o.ground) { o.ground = false; o.y -= 2; } o.rub = 0; if (!(c.took & 1 << o.id)) { c.took |= 1 << o.id; this.hurt(o, 5, c.id); } o.lastHit = c.id; } }
    if (c.drill > 0) { const prevX=c.x; c.drill -= DT; c.vx = c.ux * 1050; c.vy = c.uy * 1050; if (ghost) { c.x += c.vx * DT; c.y += c.vy * DT; } else { if (this.touch(c.x + c.ux * 18, c.y + c.uy * 18, R + 3)) this.carve(c.x + c.ux * 16, c.y + c.uy * 16, R + 6); c.vy -= this.G * DT; } if (c.drill <= 0) { c.vx *= .42; c.vy *= .42; } if (ghost) { this.rails(c,prevX); c.solo = true; return; } }
    const b = this.bounce, s = this.slide; if (c.boing > 0) { c.boing -= DT; if (c.boing <= 0) { c.vx *= .4; c.vy *= .4; } this.bounce = .97; this.slide = 1; } if(c.slideT>0) {this.slide=.995;c.slideT-=DT;}
    if(!c.ground && !(c.drill>0) && !c.boomer){
      c.vx*=this.airDrag;
    }
    if(c.ric && (c.ricUntil-=DT)<=0)c.ric=0;
    const vxBefore=c.vx,vyBefore=c.vy;
    if(c.ric){this.bounce=.99;this.slide=1;}
    this.stepBody(c);
    if(c.ric && c.hit>75)this.rebound(c,Math.hypot(vxBefore,vyBefore));
    if(!ghost && c.punched && c.hit>90 && Math.abs(vxBefore)>120 && vxBefore*c.vx<=0)this.wallHit(c);
    for(const ice of c.previewIce?[...this.ices,c.previewIce]:this.ices){
      if(Math.abs(c.x-ice.x)<ice.w && prev+R<=ice.y+1 && c.y+R>=ice.y && c.vy>=0) {
        c.y=ice.y-R; c.vy=0; c.vx*=ice.permanent?.79:.985; c.ground=Math.abs(c.vx)<20;
      }
    }
    this.bounce = b; this.slide = s;
    this.crossRing(c,ghost);
    if (c.glide && c.ground) c.glide = false; if (c.tic > 0) c.tic -= DT;
    if (c.boing > 0 && c.or && c.hit > 160 && !(c.tic > 0) && !ghost) { c.tic = .16; this.explode('choc', c.x, c.y + R * .5, c.id); }
    if((c.anvil || c.bigT>0) && !c.crushed && c.hit>150 && vyBefore>80){
      // Percer uniquement une couche mince, sans ouvrir de tunnel dans un pilier.
      let y=Math.round(c.y+R-4),end=y;
      while(end<y+91 && !this.solid(c.x,end))end++;
      while(end<y+91 && this.solid(c.x,end))end++;
      const f=this.fracture;
      if(end>y+8 && end<y+(c.anvil?74:90) && !(f && c.x>=f.x0-R && c.x<=f.x1+R && y>=f.y0-20 && y<=f.y1)){
        const rad=c.anvil?36:68;
        c.crushed=true;
        if(ghost){
          // Masque temporaire privé du viseur, jamais partagé avec la partie.
          this.mask=this.mask.slice();
          for(let row=Math.max(0,y-16);row<Math.min(end+5,this.H);row++)
            this.mask.fill(0,row*this.W+Math.max(0,Math.round(c.x)-rad),row*this.W+Math.min(this.W,Math.round(c.x)+rad));
        }else{
          this.carveRect(c.x-rad,y-16,c.x+rad,end+5);
          this.combo(c.anvil?'Percée':'Écrasement',c,c);
        }
        if(c.anvil){c.ground=false;c.hit=0;c.vx=vxBefore;c.vy=vyBefore*.8;}
      }
    }
    if (c.bigT > 0 && c.hit > 220 && !(c.tic > 0)) { c.tic = .3; if (!ghost) this.explode(c.or ? 'pasor' : 'pas', c.x, c.y + R * .6, c.id); else c.solo = true; }
    if (c.anvil && (c.hit > 0 || c.ground)) { c.anvil = 0; if (!ghost) {
      const f=this.fracture;
      if(f && c.x>=f.x0-R && c.x<=f.x1+R && c.y+R>=f.y0-14 && c.y+R<=f.y1+10)this.collapse(c.id);
      this.explode(c.or ? 'seisme' : 'enclume', c.x, c.y + R * .6, c.id); c.vx *= .1; c.vy = 0; } else c.ground = c.solo = true; }
  }
  step() {
    if (this.phase !== 'act' && this.phase !== 'after') return; this.t += DT; this.clock += DT;
    this.checkSoup();
    if(this.links.length)this.tension();
    const live = this.chars.filter(c => c.alive);
    for (const c of live) { const air = !c.ground; this.drive(c); if (air && c.hit > 160 && !c.boing) this.events.push({ t: 'land', id: c.id, x: c.x, y: c.y + R, v: c.hit }); else if (c.boing > 0 && c.hit > 160) this.events.push({ t: 'bounce', x: c.x, y: c.y }); if(this.inSoup(c))this.scald(c); }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) this.bump(live[i], live[j]);
    this.checkSoup();
    if(this.reverse>0)this.reverse-=DT;
    if(this.vortex && (this.vortex.t-=DT)<=0){const v=this.vortex;this.vortex=null;this.explode('vortex',v.x,v.y,v.owner);}
    this.stepCrates(); this.stepEggs(); this.stepProps(); const still = !this.projs.length && this.crates.every(k => k.ground) && this.props.every(o => o.ground && !o.fuse);
    if (this.phase === 'act') {
      if (this.beat === 1) { if (this.t >= this.gel) { this.phase = 'freeze'; this.events.push({ t: 'freeze' }); if (this.chars.filter(c => c.alive).length < 2 && this.over()) this.finish(); } }
      else if ((this.t > .5 && this.calm() && still) || this.t > 7) { this.phase = 'after'; this.t = 0; if (this.essai) return; if(!this.over()){
        this.collapse();
        // La fin devient plus ouverte, de façon identique des deux côtés.
        if(!this.duel && this.round===5)this.breakRails(5);
        if(!this.duel && this.round===6)this.breakRails(10);
      } this.sweep(); if (!this.over()) { if (this.round >= this.soupRound - 1) { this.soup -= this.rise; this.events.push({ t: 'rise' }); this.checkSoup(); } else if (this.round === this.soupRound - 2) this.events.push({ t: 'warn' }); } }
    } else if ((this.t > .45 && this.calm() && still) || this.t > 5) this.finish();
  }
  // Le viseur et le projectile parcourent exactement les mêmes pas à 60 Hz.
  pea(c,u){
    return {w:'pois',x:c.x,y:c.y,vx:u.x*1200,vy:u.y*1200,owner:c.id,r:10,age:0,steps:0};
  }
  advancePea(p,vel){
    const step=p.steps++;
    // Sous-pas de 4 px pour ne pas traverser les plateformes fines.
    for(let i=0;i<5;i++){
      p.x+=p.vx*DT/5;p.y+=p.vy*DT/5;
      if(p.y>=this.soup)return {kind:'soup'};
      const rail=this.railAt(p.x,p.y,p.r);
      if(rail)return {kind:'rail',rail};
      if(p.x<0 || p.x>this.W || p.y<0)return {kind:'out'};
      if(this.touch(p.x,p.y,p.r))return {kind:'wall'};
      for(const o of this.chars){
        if(!o.alive || o.fly || o.id===p.owner)continue;
        const path=vel?.[o.id]?.steps;
        const {x,y}=path?.[Math.min(step,path.length-1)]||o;
        const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
        if(d>R+p.r)continue;
        // La direction de tir domine, le côté touché permet de soulever ou rabattre.
        const normal=Sim.impact(dx/(d||1)+p.vx/1200,dy/(d||1)+p.vy/1200);
        return {kind:'target',o,x,y,...normal};
      }
      const barrel=this.props.find(t=>t.k==='tonneau'&&!t.fuse && Math.hypot(t.x-p.x,t.y-p.y)<=p.r+15);
      if(barrel)return {kind:'barrel',barrel};
    }
    if(p.steps>=32)return {kind:'range'};
  }
  resolvePea(p){
    const hit=this.advancePea(p);
    if(!hit)return;
    // Une seule parade par projectile. Le renvoi est un tir droit, sans guidage.
    if(hit.o?.shield && !p.returned){
      const shooter=this.chars[p.owner],guard=hit.o;
      const dir=Sim.impact(shooter.x-p.x,shooter.y-p.y);
      guard.shield=0;
      this.counter(guard,shooter.id);
      Object.assign(p,{owner:guard.id,vx:1200*dir.dx,vy:1200*dir.dy,steps:0,returned:true});
      return;
    }
    p.dead=true;
    if(hit.o)this.hitPower(this.chars[p.owner],hit.o,hit.dx,hit.dy,430,12);
    else if(hit.rail)this.breakRails(hit.rail.bit);
    else if(hit.barrel){hit.barrel.fuse=.08;hit.barrel.by=p.owner;}
    else if(hit.kind==='wall')this.carve(p.x,p.y,25);
    else if(hit.kind==='soup')this.events.push({t:'splash',x:p.x,y:this.soup});
    this.events.push({t:'peaPop',x:p.x,y:p.y});
  }
  stepEggs(){
    for(const p of this.projs){
      p.age+=DT;
      if(p.w==='pois'){this.resolvePea(p);continue;}
      if(p.stuck){
        if(p.age<(p.w==='tnt'?.8:1.2))continue;
      }else{
        p.vy=Math.min(p.vy+this.G*DT,900);
        p.x+=p.vx*DT;p.y+=p.vy*DT;
        if(!this.railAt(p.x,p.y,p.r) && !this.touch(p.x,p.y,p.r) && p.y<=this.soup &&
          !this.chars.some(c=>c.alive && c.id!==p.owner && Math.hypot(c.x-p.x,c.y-p.y)<R+p.r))continue;
      }
      p.dead=true;
      if(p.y>this.soup)this.events.push({t:'splash',x:p.x,y:this.soup});
      else this.explode(p.w,p.x,p.y,p.owner);
    }
    if(this.projs.some(p=>p.dead))this.projs=this.projs.filter(p=>!p.dead);
  }
  calm(){return !this.vortex && !(this.reverse>0) && this.chars.every(c=>!c.alive || ((c.ground||c.anchor>0) && !c.bees.length && !c.boomer && !(c.whirl>0 || c.punch>0)));}
  over() { return this.chars.filter(c => c.lives > 0).length < 2; }
  finish() {
    const rest = this.chars.filter(c => c.lives > 0); if (rest.length > 1) for (const c of rest) if (!c.alive) { // on revient tout frais, loin des autres
      const live = this.chars.filter(o => o.alive), far = this.surfaces().filter(q => { const t = this.touch(q.x, q.y + 2, R); return q.y < this.nextSoup - 46 && t && t[1] < -.9; }).map(q => ({ q, d: Math.min(420, ...live.map(o => Math.hypot(o.x - q.x, o.y - q.y))) + this.rand() * 60 })).sort((a, b) => b.d - a.d)[0];
      if (!far) { c.lives = 0; continue; } this.rest(c); Object.assign(c, { x: far.q.x, y: far.q.y, vx: 0, vy: 0, ground: true, alive: true, damage: 0, hp: 100, rub: 0, burns: 0 }); this.events.push({ t: 'back', id: c.id, x: c.x, y: c.y });
    }
    const end = this.chars.filter(c => c.lives > 0);
    if(this.duel && this.round>=this.duelEnd && end.length>1){
      // Au gong, départager les survivants sur les dégâts reçus puis infligés en mort subite.
      const luck=this.chars.map(()=>this.rand());
      end.sort((a,b)=>a.damage-b.damage || (b.dealt-b.duelBase)-(a.dealt-a.duelBase) || luck[b.id]-luck[a.id]);
      this.winner=end[0].id;this.phase='over';this.onPoints=true;return;
    }
    if(!end.length && !this.duel){
      const tied=this.chars.filter(c=>c.round===this.round); // tous tombés au même tour : ils se départagent
      if(tied.length>1)return this.startDuel(tied);
    }
    if (end.length < 2) { this.phase = 'over'; this.winner = (end[0] || this.lastFallen()).id;
      } else {
        this.phase='plan';
        this.links=[];
        for(const c of end){
          const before=c.energy;
          c.recover=Math.max(0,c.recover-1);
          if(this.simple)continue;
          c.energy=Math.min(MAX_ENERGY,before+1+Number(!!c.scored));
          c.anchor=0;
          this.events.push({t:'recharge',id:c.id,x:c.x,y:c.y,gain:c.energy-before,attack:!!c.scored});
        }
        this.warnRock();
        this.placeRings();
      }
  }

  /** Personne debout : le dernier à toucher la soupe, puis le plus offensif, puis le sort. Jamais l'ordre de la liste. */
  lastFallen(){
    const luck=this.chars.map(()=>this.rand());
    return [...this.chars].sort((a,b)=>(b.round||0)-(a.round||0) || ((b.fell||0)-(a.fell||0)) || b.kills-a.kills || b.dealt-a.dealt || luck[a.id]-luck[b.id])[0];
  }
  /** Mort subite : une île neuve, tout le monde à 150 %, l'énergie au maximum et une soupe qui monte vite. */
  startDuel(tied){
    this.links=[];this.contacts=0;this.last={};this.duel=true;this.duelStart=this.round;this.duelEnd=this.round+(this.round>=7?1:2);this.fracture=null;
    this.phase='plan';this.soup=this.soup0;this.soupRound=this.round+2;
    this.mask.fill(0); Object.assign(this,{lands:[],cuts:[],props:[],crates:[],projs:[],ices:[],gates:[],rings:[],routes:[],nextCrate:null,vortex:null,reverse:0,brokenRails:15});
    this.ile(.5,.54,.245,58,9);
    const floor=this.surfaces(), n=tied.length;
    tied.forEach((c,i)=>{
      const x=this.W*(.5+(n>1?(i/(n-1)-.5)*.44:0));
      const q=floor.filter(o=>o.y>this.H*.4).reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
      this.rest(c);
      Object.assign(c,{x:q.x,y:q.y,vx:0,vy:0,ground:true,rub:0,alive:true,lives:1,hp:100,spice:0,damage:150,recover:0,still:0,duelBase:c.dealt,energy:this.simple?0:MAX_ENERGY,rescue:false,round:undefined,fell:0,lastHit:-1,ring:-1,hand:c.hand.filter(h=>!h.once)});
    });
    this.events.push({t:'duel',ids:tied.map(c=>c.id)});
  }

  // ---------- chocs ----------
  // L’impact dépend du cumul avant le coup. Après 100 %, le multiplicateur tend vers 4.
  static knockback(damage){
    return damage<=100 ? 1+damage/50 : 4-50/(damage-50);
  }
  impulse(c){
    const start=this.chars.length===2 ? .76 : .88;
    const scale=this.round<=2?start*.76:this.round>=6?1.09:1;
    return .68*Elan.knockback(c.damage)*(this.duel?1:scale);
  }
  hurt(c,n,owner){

    n=Math.round(n);
    if(n<=0)return;
    c.damage+=n;
    if(owner>=0 && owner!==c.id){
      c.lastHit=owner;
      const attacker=this.chars[owner];
      attacker.dealt+=n;
      attacker.turnDamage=(attacker.turnDamage||0)+n;
      attacker.scored=attacker.turnDamage>=OFFENSE;
      if(!(this.clock-attacker.comboAt<.85)){attacker.hits=0;attacker.streakTotal=0;}
      attacker.comboAt=this.clock;attacker.hits++;attacker.streakTotal+=n;
      attacker.multi=Math.max(attacker.multi,attacker.hits);
      this.events.push({t:'damage',id:c.id,by:owner,n,x:c.x,y:c.y,total:attacker.streakTotal,hits:attacker.hits});
      if(Math.hypot(c.vx,c.vy)>285)c.chain={by:owner,until:this.clock+.92,count:1,seen:(1<<owner)|(1<<c.id)};
    }
    this.events.push({t:'hurt',id:c.id,n,x:c.x,y:c.y});
  }
  bump(a, b) {
    const key = Math.min(a.id,b.id)*4 + Math.max(a.id,b.id), bit = 1 << key;
    if (!a.alive || !b.alive || a.fly || b.fly) { this.contacts &= ~bit; return; }
    const ra = R*a.big, rb = R*b.big, dx = b.x-a.x, dy = (b.y-rb)-(a.y-ra);
    const d = Math.hypot(dx,dy), gap = d-ra-rb;
    // Un contact persiste malgré les petites oscillations du sol entre deux images.
    if (gap > 16) this.contacts &= ~bit;
    if (gap > 5 || (a.ground && b.ground && a.big+b.big < 2.1)) return;
    const nx = d ? dx/d : (a.id < b.id ? 1 : -1), ny = d ? dy/d : 0;
    const push = Math.max(0, Math.min(2*R,-gap)/2);
    const place = (c,sign) => {
      const x=c.x+nx*push*sign, y=c.y+ny*push*sign;
      if (!this.touch(x,y,R-2)) { c.x=x; c.y=y; }
    };
    if (b.big <= a.big && !(b.anchor>0)) place(b,1);
    if (a.big <= b.big && !(a.anchor>0)) place(a,-1);
    const close = (a.vx-b.vx)*nx + (a.vy-b.vy)*ny;
    if (close <= 0) return;
    if ((this.contacts & bit) || close < 90*this.slow || this.clock-(this.last[key] ?? -9)<.16) {
      if (gap > 0) return;
      this.contacts |= bit;
      // Annuler seulement la compression, sans dégâts ni nouvelle impulsion.
      const freeA = !a.ground && !a.anchor && !a.frozen;
      const freeB = !b.ground && !b.anchor && !b.frozen;
      const share = close / (Number(freeA)+Number(freeB) || 1);
      if (freeA) { a.vx-=nx*share; a.vy-=ny*share; }
      if (freeB) { b.vx+=nx*share; b.vy+=ny*share; }
      // Faire glisser le légume du haut si les centres sont exactement alignés.
      const top=ny>0?a:b, base=ny>0?b:a;
      if (Math.abs(ny)>.94 && (base.ground || base.anchor || base.frozen) &&
          (top===a?freeA:freeB) && Math.abs(top.vx)<44) {
        const side=Math.sign(top.x-base.x) || Math.sign(top.vx) || (top.x<this.W/2?1:-1);
        top.vx=side*44;
      }
      return;
    }
    this.contacts |= bit;
    this.last[key]=this.clock;
    // Résoudre les deux parades avant de modifier les vitesses.
    if(a.shield && b.shield){
      a.shield=b.shield=0;
      for(const [self,other] of [[a,b],[b,a]]){
        this.counter(self,other.id);
        this.events.push({t:'parade',id:self.id,x:self.x,y:self.y});
      }
      if(!a.anchor && !b.anchor){
        a.vx-=nx*close*.72;a.vy-=ny*close*.72;
        b.vx+=nx*close*.72;b.vy+=ny*close*.72;
      }
      return;
    }
    if(a.anchor>0 || b.anchor>0){
      if(a.anchor>0)this.counter(a,b.id);
      if(b.anchor>0)this.counter(b,a.id);
      return;
    }
    if(this.block(a,b.id) || this.block(b,a.id)) return;
    if(a.boing>0 && b.anvil) { b.anvil=0;b.vy=-720*this.impulse(b);return; }
    if(b.boing>0 && a.anvil) { a.anvil=0;a.vy=-720*this.impulse(a);return; }
    const airborne=!a.ground && !b.ground;
    const m = c => c.boomer && c.boomer.t>.35 && c.or ? 5 : c.big > 2 ? 6 : c.big > 1 ? 3.6 : c.spice ? 4 : c.ricUntil>0 && c.ric ? 2.4 : c.dash > 0 ? (this.simple?2.45:1.65) : c.anvil ? 2.6 : c.drill > 0 ? 3.2 : c.boing > 0 ? 3 : 1, ma = m(a), mb = m(b), sa = Math.max(0, a.vx * nx + a.vy * ny), sb = Math.max(0, -(b.vx * nx + b.vy * ny)), J = close * .9 / (ma + mb); // chacun repart selon la masse de l'autre et sa propre mollesse
    const ja = J * mb * this.impulse(a) * (sa > sb ? .5 : 1), jb = J * ma * this.impulse(b) * (sb > sa ? .5 : 1),
      cap = c => { const v = Math.hypot(c.vx, c.vy); if (v > 1500) { c.vx *= 1500 / v; c.vy *= 1500 / v; } };
    const rocketA=a.dash>0,rocketB=b.dash>0;
    if (!a.anvil) { a.vx -= nx * ja; a.vy -= ny * ja; } if (!b.anvil) { b.vx += nx * jb; b.vy += ny * jb; } cap(a); cap(b); a.ground = b.ground = false; a.rub = b.rub = 0; a.dash = b.dash = 0; a.glide = b.glide = false; a.eggs = b.eggs = 0; if (a.drill > .1) a.drill = .1; if (b.drill > .1) b.drill = .1;
    const by = sa > sb ? a : b, to = by === a ? b : a;
    const relay=by.chain, chained=relay && this.clock<relay.until && close>195 && !(relay.seen & (1<<to.id));
    const owner=chained?relay.by:by.id,sign=by===a?1:-1;
    if(by.spice){
      const force=(by.spice===2?620:415)*this.impulse(to);
      to.vx+=nx*sign*force;to.vy+=ny*sign*force;
      this.hurt(to,by.spice===2?23:14,owner);
      this.combo('Coup pimenté',by,to);by.spice=0;
    }
    if(airborne && by.boing>0 && close>120){
      to.vx+=nx*sign*235;to.vy+=ny*sign*235;this.hurt(to,8,by.id);this.combo('Rebond aérien',by,to);
    }
    const impact=(n,m,rocket)=>Math.min(30,n/85*Math.sqrt(m)*(rocket?(this.simple?1.12:.78):1));
    this.hurt(b,impact(sa,ma,rocketA),by===a?owner:a.id);
    this.hurt(a,impact(sb,mb,rocketB),by===b?owner:b.id);
    if(chained){
      const extra=Math.min(420,close*.57);
      to.vx+=sign*nx*extra;to.vy+=sign*ny*extra;
      this.hurt(to,8+relay.count*3,owner);
      const link={by:owner,until:this.clock+.92,count:relay.count+1,seen:relay.seen|(1<<to.id)};
      by.chain=to.chain=link;by.lastHit=owner;
      this.events.push({t:'chain',id:owner,x:to.x,y:to.y,count:link.count});
    }
    cap(a);cap(b);
    this.events.push({ t:'smash',by:owner,to:to.id,x:a.x+nx*ra,y:a.y-ra+R+ny*ra,v:close,big:by.big>1 });
  }
  explode(w, x, y, owner) {
    const K = WEAPONS[w], own = MIENS.has(w), ev = { t: 'boom', w, x, y, r: K.r, owner, hits: [] }; this.events.push(ev); this.breakRails(this.railsInBlast(x,y,K.r)); this.carve(x, y, K.hole || K.r * .6);
    for(const box of this.crates){
      const dx=box.x-x,dy=box.y-y,d=Math.hypot(dx,dy)||1;
      if(d>K.r+18)continue;
      box.ground=false;box.vx=dx/d*420;box.vy=dy/d*240-320;
    }
    for (const c of this.chars) {
      if (!c.alive || c.fly || own && c.id === owner) continue; const f = this.reach(w, x, y, c) / (c.big > 1 ? 2.2 : 1); if (!f || this.block(c,owner)) continue; c.mag=0; const {dx,dy}=Sim.impact(c.x-x,c.y-y), k = K.push * f * this.slow * this.impulse(c);
      if (!c.ground) ev.air = true; ev.hits.push(c.id); c.vx+=dx*k; c.vy+=dy*k; c.ground = false; c.rub = 0; c.glide = false; this.hurt(c, K.dmg * f, owner);
    }
    let n = 0; for (const o of this.props) if (o.k === 'tonneau' && !o.fuse && this.reach(w, x, y, o)) { o.fuse = .13 + .06 * n++; o.by = owner; }
  }
  scald(c) {
    if(!c.alive || c.fly || this.tryRescue(c))return;
    const by = c.lastHit, chain=c.chain?.count>1 && c.chain.by===by; c.lives--; c.fell = this.clock; c.alive = false; c.hp=0; c.round = this.round; this.rest(c); c.vx = c.vy = 0; if (by >= 0 && by !== c.id) { const attacker=this.chars[by];attacker.kills++; if(!this.simple){this.gild(by);
      const gain=Number(attacker.energy<MAX_ENERGY);attacker.energy+=gain;
      this.events.push({t:'koBonus',id:by,gain,x:attacker.x,y:attacker.y}); }}
    this.events.push({ t: 'splash', x: c.x, y: this.soup, big: true }, { t: 'die', id: c.id, how: 'soup', by, chain, x: c.x, y: this.soup, last: c.lives < 1 });
  }

  // ---------- prévisions ----------
  clone() { const log = [...this.log]; log[this.round] = [...log[this.round]]; const o = Object.assign(Object.create(Elan.prototype), this, { mask: this.mask.slice(), links:this.links.map(l=>({...l})), ices:this.ices.slice(), vortex:this.vortex && {...this.vortex}, gates:this.gates.slice(), chars: this.chars.map(c => ({ ...c, ammo: {},  bees:c.bees.map(b=>({...b})), boomer:c.boomer && {...c.boomer}, hand: c.hand.map(q => ({ ...q })), fly: c.fly && { ...c.fly }, hook: c.hook && { ...c.hook } })), crates: this.crates.map(k => ({ ...k })), props: this.props.map(k => ({ ...k })), projs: this.projs.map(p => ({ ...p })), events: [], last: { ...this.last }, log, rand: rng(0) }); o.rand.load(this.rand.state()); return o; }
  /** Trajet d'un élan (v) ou d'une carte (k, u) : points tous les 3 pas. */
  path(c, { v, k, or, u }, T = 1.6, trace=false) {
    const b = { ...c, fly:c.fly && {...c.fly}, boomer:c.boomer && {...c.boomer}, hook:c.hook && {...c.hook}, id: undefined }, pts = [];
    if(trace)pts.steps=[];
    const startRing=c.ring,originalMask=this.mask;
    b.previewBroken=this.brokenRails;
    if(k==='bombe')b.previewBroken|=this.railsInBlast(c.x,c.y,WEAPONS[or?'mega':'dynamite'].r);
    if (v) { if(this.phase==='plan' && !c.fly) this.rest(b); this.leave(b, v); } else if (k) { if (k === 'echange') return [[c.x, c.y]]; this.unleash(b, { k, or, u }, true); }
    try { for (let i = 0; i < T * 60 / this.slow; i++) { this.drive(b, true);
      if(trace)pts.steps.push({x:b.x,y:b.y,big:b.big,vx:b.vx,vy:b.vy});
      if(b.previewBroken!==this.brokenRails){
        pts.breaks=b.previewBroken & ~this.brokenRails;
        pts.firstBreak??=i+1;
      }
      if(b.ring!==startRing && pts.ring===undefined){
        pts.ring=b.ring; pts.contact=i+1;
      }
      if (i % 3 === 0) pts.push([b.x, b.y]); if(this.inSoup(b))pts.fall=i+1; if (pts.fall || (b.ground && i > 2) || (k && b.solo && !(b.drill > 0))) { pts.push([b.x, b.y]); break; } } } finally { this.mask=originalMask; }
    return pts;
  }
  /** Ce que fera la carte si les autres ne changent rien : trajet, zone touchée, rivaux concernés et sens dans lequel ils partiront. vel[id] = où chacun est en train d'aller. */
  vise(c, q, vel = {}) {
    const pts = this.path(c, q, q.k === 'ballon' ? 3 : 1.6,true), end = pts[pts.length - 1], out = { pts, zone: null, foes: [] }, at = (o, i) => { const v = vel[o.id]; return v ? v[Math.min(i, v.length - 1)] : [o.x, o.y]; }, n = pts.length - 1, land = n < 32 / this.slow && end[1] < this.soup - 6;
    // Un bouclier déjà reçu dans un anneau est visible de tous.
    const impact=(o,f)=>{
      if(f.contact && (o.shield || o.anchor>0 || o.frozen>0))Object.assign(f,{blocked:true,f:0});
      out.foes.push(f);
    };
    if(q.k==='petitpois'){
      const p=this.pea(c,q.u);
      let hit;
      do {hit=this.advancePea(p,vel);} while(!hit);
      out.shot={x:p.x,y:p.y,kind:hit.kind};
      if(hit.o)impact(hit.o,{id:hit.o.id,x:hit.x,y:hit.y,dx:hit.dx,dy:hit.dy,contact:true,f:Math.min(1,.6*this.impulse(hit.o))});
      return out;
    }
    if (q.k === 'enclume' && land) out.zone = { w: q.or ? 'seisme' : 'enclume', x: end[0], y: end[1] + R * .6, i: n }; if (q.k === 'geant' && land) out.zone = { w: q.or ? 'pasor' : 'pas', x: end[0], y: end[1] + R * .6, i: n }; if (q.k === 'bombe') out.zone = { w: q.or ? 'mega' : 'dynamite', x: c.x, y: c.y, i: 0 }; if (q.k === 'aimant') out.zone = { x: c.x, y: c.y, r: ATTIRE[+!!q.or], i: 0 };
    if(q.k==='tornade' || q.k==='ancre' && q.or) out.zone={x:c.x,y:c.y,r:q.k==='ancre'?200:q.or?340:235,i:0,push:q.k==='tornade'};
    if(q.k==='filet'){
      out.link=this.tie(c,q.u,q.or);
      if(out.link)for(const id of [out.link.a,out.link.b]){
        const o=this.chars[id];if(id!==c.id)out.foes.push({id,x:o.x,y:o.y,dx:0,dy:0,f:0});
      }
      return out;
    }
    if(q.k==='piment'||q.k==='bouclier'||q.k==='ancre'&&!q.or)return out;
    if(q.k==='demolition'||q.k==='inversion'){
      for(const o of this.near(c,Infinity))out.foes.push({id:o.id,x:o.x,y:o.y,dx:q.k==='inversion'?0:o.x<this.W/2?-1:1,dy:q.k==='inversion'?-1:-.25,f:.7});
      return out;
    }
    if(q.k==='tsunami'){
      for(const o of this.near(c,Infinity))if(o.y+R>=this.soup-Math.round(this.H*VAGUE))out.foes.push({id:o.id,x:o.x,y:o.y,dx:0,dy:1,f:.5});
      return out;
    }
    if(q.k==='architecte')out.ice=this.platform(c,q.u);
    if(q.k==='trou')out.zone={...this.targetPoint(c,q.u),w:'vortex',i:0};
    if(q.k==='mine')out.zone={...this.targetPoint(c,q.u,145),w:'tnt',i:0};
    if(q.k==='apocalypse')out.zone={...this.targetPoint(c,q.u),r:250,i:0};
    if(q.k==='voleur'){
      const t=this.prey(c,q.u);
      if(t)out.foes.push({id:t.id,x:t.x,y:t.y,f:0,dx:0,dy:0});
      return out;
    }
    if(q.k==='glace') out.ice=this.iceAt(c,q.u,q.or);
    if(q.k==='portail'){
      out.portal=this.exitAt({x:c.x,y:c.y-1},q.u);
      out.zone={x:out.portal.x1,y:out.portal.y1,r:165,i:0,push:true};
    }
    if(q.k==='essaim' || q.k==='gant'){
      const glove=q.k==='gant';
      const targets=glove?this.near(c,180):this.targets(c,q.u,q.or);
      for(const o of targets){
        const hit=glove?this.glove(c,o,q.u):Sim.impact(o.x-c.x,o.y-c.y);
        if(hit)impact(o,{id:o.id,x:o.x,y:o.y,...hit,f:Math.min(1,.5*this.impulse(o)*(hit.strength||1)),contact:true});
      }
      return out;
    }
    if (out.zone && out.zone.w) {
      out.zone.r=WEAPONS[out.zone.w].r;
      pts.breaks=(pts.breaks||0)|this.railsInBlast(out.zone.x,out.zone.y,out.zone.r);
    }
    if (q.k === 'echange') { const o = this.prey(c, q.u); if (o) out.foes.push({ id: o.id, x: o.x, y: o.y, blocked:!!(o.shield || o.anchor || o.frozen), swap:!(o.shield || o.anchor || o.frozen) }); return out; }
    for(const o of this.near(c,Infinity)){
      const z=out.zone;
      if(z){
        // Une explosion instantanée touche la position actuelle, avant le premier pas.
        const [x,y]=z.i===0?[o.x,o.y]:at(o,z.i);
        const f=z.w?this.reach(z.w,z.x,z.y,{...o,x,y}):Math.hypot(x-z.x,y-z.y)<z.r?.6:0;
        if(f){
          const push=z.w||z.push,sign=q.k==='aimant'?-1:1;
          const normal=Sim.impact((x-z.x)*sign,(y-z.y)*sign);
          impact(o,{id:o.id,x,y,...normal,contact:!!push,f:q.k==='ancre'?0:Math.min(1,f*this.impulse(o)*.6)});
          continue;
        }
      }
      if(CARTES[q.k].inertia)continue;
      // Chercher le contact à 60 Hz même si les pointillés sont plus espacés.
      const other=vel[o.id]?.steps;
      for(let j=0;j<pts.steps.length;j++){
        const a=pts.steps[j],b=other?.[Math.min(j,other.length-1)]||o;
        const ra=R*(a.big||1),rb=R*(b.big||1);
        const dx=b.x-a.x,dy=b.y-rb-a.y+ra;
        if(Math.hypot(dx,dy)>ra+rb+5)continue;
        const hit=Sim.impact(dx,dy);
        if((a.vx-b.vx)*hit.dx+(a.vy-b.vy)*hit.dy<40)continue;
        impact(o,{id:o.id,x:b.x,y:b.y,...hit,f:Math.min(1,.4*this.impulse(o)),contact:true});
        break;
      }
    } return out;
  }
  /** Ce qu'un bot prépare : sa carte, et ce qu'il en fait. Attaque (et qui), défense, fuite (et où) ou attente. Son angle exact reste secret. */
  intent(c,plan,vel={}) {
    const q=plan?.u && c.hand[plan.i];
    if(!q)return {kind:'attend'};
    const u=plan.u, family=CARTES[q.k].famille;
    if(['bouclier','ancre','glace','architecte'].includes(q.k))return {kind:'defense',k:q.k,u};
    const foes=this.vise(c,{k:q.k,or:q.or,u},vel).foes.map(f=>{
      const o=this.chars[f.id],d=Math.hypot(o.x-c.x,o.y-c.y)||1;
      return {id:f.id,s:d*(2-((o.x-c.x)*u.x+(o.y-c.y)*u.y)/d)};
    }).sort((a,b)=>a.s-b.s);
    if(foes.length)return {kind:'attaque',k:q.k,to:foes.map(f=>f.id),u};
    return {kind:family==='legende'?'attaque':'fuite',k:q.k,to:[],u};
  }
  finale(plans) { const o = this.clone(); let last = null; o.play(plans); for (let i = 0; i < 1500 && !['plan', 'freeze', 'over'].includes(o.phase); i++) { o.step(); for (const e of o.events) if (e.t === 'die') last = { i, x: e.x, y: e.y, id: e.id }; o.events.length = 0; } return o.phase === 'over' && !o.onPoints ? last : null; }

  // ---------- bots : ils essaient quelques gestes sur une copie du monde et gardent le meilleur ----------
  * thinking(i, lvl, rand = Math.random) {
    const choices=Elan.choices(this.chars[i]);
    const me0 = this, me = this.chars[i]; if (!me.alive || me.fly) return null; const S = [{ n: 7, err: .42, pow: .3 }, { n: 15, err: .15, pow: .12 }, { n: 32, err: .03, pow: .03 }][lvl], two = this.phase === 'freeze', foes = this.chars.filter(c => c.alive && c.id !== i), all = [null], rivals = this.chars.map(c => { if (!c.alive || c.id === i || !two) return null; const t = this.chars.filter(o => o.alive && o !== c).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0]; if (!t || rand() > .72) return null; const d = Math.hypot(t.x - c.x, t.y - c.y) || 1; const allowed=Elan.choices(c);return { i: allowed[Math.floor(rand()*allowed.length)], u: { x: (t.x - c.x) / d, y: (t.y - c.y) / d } }; }); // ce que les autres feront sans doute
    foes.sort((a,b)=>b.still-a.still);
    const line=this.nextSoup<this.soup ? this.nextSoup-8 : Infinity;
    const rate = function* (plan) { const o = me0.clone(); o.essai = true; const damage = o.chars.map(c => c.damage), lf = o.chars.map(c => c.lives), plans = two && lvl ? rivals.slice() : o.chars.map(() => null); plans[i] = plan; o.play(plans); let near = 1e9;
      for (let k = 0; k < (two ? 105 : 130); k++) { o.step(); if (o.phase === 'freeze') o.play([]); const m = o.chars[i]; for (const c of o.chars) if (c.id !== i && c.alive && m.alive) near = Math.min(near, Math.hypot(c.x - m.x, c.y - m.y)); o.events.length = 0; if (o.phase !== 'act') break; if (k % 12 === 11) yield; }
      let s = rand() * 6 - Math.min(near, 400) * .03; o.chars.forEach((c, k) => { const fall = lf[k] > c.lives, lost = c.damage - damage[k], risk = !fall && c.y > o.soup - 130 && !c.ground ? 14 : 0; s += k === i ? -(fall ? 95 : 0) - lost * .6 - risk * 1.6 : (fall ? 80 : 0) + lost + risk; }); if (o.chars[i].ring>=0 && me.ring<0) s+=({bonbons:12,potager:6,lune:2,banquise:2,volcan:2})[o.arenaKind]||0;
      // La montée annoncée compte comme une chute pour qui finit le tour sous la ligne.
      for(const c of o.chars)if(c.alive && !c.fly && c.y>=line)s+=c.id!==i ? (two?40:0) : c.rescue ? -20 : two ? -75 : -14;
      if(me.rescue && !o.chars[i].rescue)s-=24;
      if (!plan) s -= 7; if(two && plan)s+=me.hand[plan.i].once?5:-Elan.cost(me.hand[plan.i])*.9;
      if(!me.rescue && o.chars[i].rescue)s+=12;
      const fault=me0.fracture, hero=o.chars[i];
      if(fault && hero.x>=fault.x0 && hero.x<fault.x1 && Math.abs(hero.y+R-fault.top[Math.floor(hero.x-fault.x0)])<15)s-=two?26:5;
      if(o.chars[i].hand.length>me.hand.length)s+=10;
      if(two && plan && me.hand[plan.i].k==='piment')s+=6;
      if(two && plan && me.hand[plan.i].k==='filet' && foes.length>1)s+=5;
      if(!me.scored && o.chars[i].scored)s+=5;
      for(const foe of foes)if(foe.still>=2){
        const t=o.chars[foe.id];
        s+=Math.max(0,1-Math.hypot(t.x-hero.x,t.y-hero.y)/480)*21;
        if(t.damage>foe.damage)s+=24;
      }
      s+=Math.max(0,o.chars[i].energy-me.energy)*2; return s; };
    if (two) for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], a = k < S.n * .5 && f ? Math.atan2(f.y + f.vy * .22 - me.y, f.x + f.vx * .22 - me.x) + (rand() - .5) * .5 : rand() * 6.283; all.push({ i: choices[k%choices.length], u: { x: Math.cos(a), y: Math.sin(a) } }); }
    else for (let k = 0; k < S.n; k++) { const f = foes[k % Math.max(1, foes.length)], v = f && k < S.n * .75 && this.lob(me, { x: f.x + (rand() - .5) * 60, y: f.y - 10 }, .1 + rand() * 1.05, this.vMax), a = -Math.PI * (.08 + .84 * rand()), z = this.vMax * (.4 + .6 * rand()); all.push({ v: v || { x: Math.cos(a) * z, y: Math.sin(a) * z } }); }
    if(two && this.simple){
      // Les trois options ont un rôle distinct, quelle que soit la taille du groupe.
      for(const foe of foes){
        const d=Math.hypot(foe.x-me.x,foe.y-me.y),t=Math.min(.48,d/1200);
        const angle=Math.atan2(foe.y+foe.vy*t+(foe.ground?0:this.G*t*t*.5)-me.y,foe.x+foe.vx*t*.7-me.x);
        all.push({i:2,u:{x:Math.cos(angle),y:Math.sin(angle)}});
      }
    }
    if(!two) for(const v of this.routes[i]||[]) if(v) all.push({v});
    let best = null, bs = -1e9; for (const p of all) { const s = yield* rate(p); if (s > bs) { bs = s; best = p; } yield; }
    if (!best) return null; const g = () => rand() + rand() - 1, q = best.v || best.u, a = g() * S.err, m = best.v ? 1 + g() * S.pow : 1, w = { x: (q.x * Math.cos(a) - q.y * Math.sin(a)) * m, y: (q.x * Math.sin(a) + q.y * Math.cos(a)) * m };
    // Après l'erreur de visée, éviter les chutes manifestes. Le bot ne lit pas les choix adverses.
    if(two && this.round<=3 && !me.rescue && !this.duel){
      const card=me.hand[best.i];
      // Un vol en duel peut durer plus de deux secondes avant de passer derrière une barre.
      const falls=move=>this.path(me,move,this.chars.length===2?4:2.5).fall;
      if(falls({...card,u:w})){
        if(!falls({...card,u:q}))return best;
        const u={x:me.x<this.W/2?.76:-.76,y:-.65};
        if(!falls({...me.hand[0],u}))return {i:0,u};
        if(!falls({}))return null;
      }
    }
    return best.v ? { v: w } : { i: best.i, u: w };
  }
}
Elan.VAGUE=VAGUE;
root.Elan = Elan; root.CARTES = CARTES; Object.assign(Elan,{OFFENSE,BASE,SIMPLE,DECKS,LEGENDS,LOOT,START_ENERGY,MAX_ENERGY,MAX_CARDS}); Elan.cooking=cooking; Elan.KINDS = KINDS; Elan.ARENES = ARENES; Elan.VIES = VIES; Elan.TAILLE = TAILLE;
})(typeof window === 'undefined' ? module.exports : window);
