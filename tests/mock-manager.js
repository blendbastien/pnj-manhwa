const callbacks = new Map(), registrations = new Map(), values = {}, writes = [], instances = new Map();
const addHook = (key, cb) => {const a = callbacks.get(key) || []; a.push(cb);callbacks.set(key, a)};
globalThis.Hooks = { on: addHook, once: addHook, callAll(key, ...args) {return (callbacks.get(key)||[]).map(cb=>cb(...args));} };
const deepClone = x => structuredClone(x);
function mergeObject(a,b,opt={}) {
  const dst = opt.inplace===false ? deepClone(a) : a;
  for (const [k,v] of Object.entries(b??{})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) dst[k]=mergeObject(dst[k]??{},v);
    else dst[k]=deepClone(v);
  }
  return dst;
}
const escapeHTML = s => String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const debounce=(fn,ms)=>{let t;return function(...a){clearTimeout(t);t=setTimeout(()=>fn.apply(this,a),ms)}};
const randomID=n=>Math.random().toString(36).slice(2,2+n);
class ApplicationV2 {
  constructor(opts={}) {
    this.options=mergeObject(this.constructor.DEFAULT_OPTIONS||{},opts,{inplace:false});
    this.id=this.options.id||randomID(14); this.rendered=false;this.position={...this.options.position};
  }
  setPosition(x={}) {
    Object.assign(this.position,x);
    for(const k of ['width','height']) if(this.position[k]) this.element.style[k]=typeof this.position[k]==='number'?this.position[k]+'px':this.position[k];
    return this.position;
  }
  async render(o={}) {
    if(!this.element) {
      this.element=document.createElement('section');this.element.id=this.id;
      this.element.className='application '+(this.options.classes||[]).join(' ');
      const w=this.options.window||{};
      this.element.innerHTML='<header class="window-header"><i class="'+(w.icon||'')+'"></i><h1 class="window-title">'+escapeHTML(w.title)+'</h1><i class="fa-solid fa-ellipsis-vertical"></i><i class="fa-solid fa-xmark"></i></header><div class="window-content"></div>';
      this.element.querySelector('.fa-xmark').addEventListener('click',()=>this.close());
      document.body.append(this.element);
      this.setPosition(this.id==='pm-manager'?globalThis.mockDimensions||{}:{});
      this.window={content:this.element.querySelector('.window-content')};
      instances.set(this.id,this);
    }
    const ctx=await this._prepareContext?.(o)??{};
    const markup=await this._renderHTML(ctx,o);
    await this._replaceHTML(markup,this.window.content,o);
    this.rendered=true;
    await this._onRender?.(ctx,o);
    return this;
  }
  bringToFront() {}
  async close() {this.rendered=false;this.element?.remove();instances.delete(this.id);this.element=null;await this._onClose?.();}
}
class DialogV2 {
  static async confirm(o){globalThis.lastDialog=o;return true}
  static async prompt(o){globalThis.lastDialog=o;return null}
  static async wait(o){globalThis.lastDialog=o;return 'cancel'}
}
globalThis.foundry={applications:{api:{ApplicationV2,DialogV2},instances,ux:{TextEditor:{implementation:{enrichHTML:s=>s}}}},utils:{deepClone,mergeObject,escapeHTML,debounce,randomID},audio:{AudioHelper:{play(){}}}};
const coll=rows=>Object.assign(rows,{get:id=>rows.find(x=>x.id===id),has:id=>rows.some(x=>x.id===id),contents:[...rows],size:rows.length});
const user=(id,name,isGM=false)=>({id,name,isGM,getFlag(){},setFlag(){},active:true,flags:{}});
const gm=user('gm','Maître de jeu',true),player=user('player','Camille'),other=user('other','Sacha');
const users=coll([gm,player,other]);users.activeGM=gm;
const ids=['lysandre','dorian','amara','ronan','silas','yuna','kael','iris'];
const names=['Lysandre','Dorian','Amara','Ronan','Silas','Yuna','Kaël','Iris'];
const actors=coll(ids.map((id,i)=>({id,name:names[i],img:'/testfaces/'+i+'.svg',uuid:'Actor.'+id,type:'npc',documentName:'Actor',sheet:{render(){globalThis.openedSheet=id}}})));
const npcs=Object.fromEntries(ids.map(id=>[id,{revealed:id!=='dorian',look:{},crop:{x:50,y:18,z:100}}]));
const group=(id,name,members,color='#c5aa73',parent='',world='Éos')=>({id,name,members,color,parent,world,gmg:'',look:{},show:''});
const groups=[
  group('castleblack','Castleblack',ids),
  group('cour','Cour royale',ids.slice(0,3),'#cca4a9','castleblack'),
  group('millionbell','Millionbell',['lysandre','dorian','silas','iris'],'#6ec0ad'),
  group('larmes','Cité des Larmes',['amara','yuna','ronan'],'#78bdfa'),
  group('asterolia','Astérolia',['kael','yuna'],'#b79ad9'),
  group('nova','Nova Astra',['dorian','silas'],'#d198ff','','Novastella')
];
globalThis.game={user:gm,users,actors,documentTypes:{Actor:['npc']},folders:coll([]),items:coll([]),journal:coll([]),world:{title:'Éos'},modules:new Map([['pnj-manhwa',{active:true}]]),
  keybindings:{register(){}},socket:{on(){},emit(){}},ready:false,
  settings:{register(ns,k,o){registrations.set(k,o);values[k]=deepClone(o.default)},get(ns,k){return values[k]},
    async set(ns,k,v){writes.push([k,deepClone(v)]);await Promise.resolve(); values[k]=deepClone(v);registrations.get(k)?.onChange?.(values[k]);Hooks.callAll('updateSetting',{key:ns+'.'+k});return v;}}
};
globalThis.fromUuid=async uuid=>actors.find(x=>x.uuid===uuid);
globalThis.ui={notifications:{warn:console.warn,info:console.info,error:console.error}};
const api=await import('/scripts/main.js');
const {Manager}=await import('/scripts/manager.js');
await Promise.all(Hooks.callAll('init'));
Object.assign(values,{xMig:true,xSecs7:true,byWorld:true,worldShut:['Novastella']});
Object.assign(values.data,{groups,npcs,fav:'castleblack'});
Object.assign(values.scene,{active:true,groups:[{id:'castleblack',shown:ids.slice(0,3)}],speakers:['lysandre']});
game.ready=true;
await Promise.all(Hooks.callAll('ready'));
const open=game.modules.get('pnj-manhwa').api.open;
open();
Object.assign(globalThis,{api,Manager,manager:Manager.instance,values,writes,player,gm,other,actors,ids,shown:()=>[...new Set(api.getScene().groups.flatMap(g=>g.shown))]});
