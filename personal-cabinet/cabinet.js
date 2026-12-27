/* SNARK personal cabinet: standalone drop-in component. No framework, no globals except SNARKCabinet. */
(() => {
'use strict';
if (window.SNARKCabinet) return;
const selfScript=document.currentScript;
const apiUrl=selfScript?.dataset.api || new URL('./api/api.php',selfScript.src).href;
let account=null, csrf='', pendingSave=null, activeSpace=null, activeThread=null, activeUser=null;
let root,host,dialog,content,status,notices,overlay,clock,editor=null;
const style=`
:host{all:initial;display:inline-block;color:#eaf2f7;font:14px/1.5 system-ui,Arial,sans-serif}
*,*:before,*:after{box-sizing:border-box}button,input,textarea{font:inherit}
button{cursor:pointer;border:1px solid #536d81;background:#294052;color:#edf5fa;padding:8px 11px;border-radius:8px}
button:hover{border-color:#e9a34d}button:disabled{opacity:.5;cursor:default}
button.primary{color:#17232c;background:#f3ad58;border-color:#f3ad58;font-weight:700}
a{color:#b4d7fb}label{display:block;margin:8px 0 3px;color:#c9dae5}
input,textarea{width:100%;border:1px solid #557186;border-radius:7px;background:#10232e;color:white;padding:9px;margin:3px 0}
textarea{min-height:76px;resize:vertical}
.toolbar{display:flex;align-items:center;gap:8px}.indicator{font-size:12px;color:#b4c4d1}
.overlay[hidden]{display:none}.overlay{position:fixed;z-index:2147483600;inset:0;background:#000b;display:grid;place-items:center;padding:12px}
.panel{width:min(660px,98vw);max-height:91vh;overflow:auto;background:#192934;border:1px solid #536c7b;border-radius:14px;padding:18px;box-shadow:0 22px 90px #000b;color:#eaf2f7}
.head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
h2{font-size:21px;margin:0}h3{font-size:16px;margin:12px 0 5px}
.bar,.actions,.tabs{display:flex;flex-wrap:wrap;align-items:center;gap:7px;margin:9px 0}
.row{border-bottom:1px solid #40535d;padding:11px 0}.muted{color:#b8c9d3;font-size:13px}
.warn{color:#ffc38c;font-size:13px;white-space:pre-wrap}.success{color:#ade6bd}
.checkline{display:flex;gap:6px;align-items:center}.checkline input{width:auto}
.small{font-size:12px}.badge{background:#b44434;color:white;border-radius:10px;padding:1px 5px;font-size:11px}
`;
function el(tag,props={},...children){
 const n=document.createElement(tag);
 for(const [k,v] of Object.entries(props)){if(k==='class')n.className=v;else if(k==='type'||k==='placeholder'||k==='title')n.setAttribute(k,v);else if(k==='value')n.value=v;else if(k==='checked')n.checked=!!v;else if(k==='onclick')n.addEventListener('click',v);else if(k==='onsubmit')n.addEventListener('submit',v);else if(k==='onchange')n.addEventListener('change',v);else if(k==='disabled')n.disabled=v;else if(k==='id')n.id=v;else if(k==='name')n.name=v;else if(k==='required')n.required=!!v;}
 for(const x of children.flat()){if(x!==undefined&&x!==null)n.append(x instanceof Node?x:document.createTextNode(String(x)));}
 return n;
}
function button(text,fn,kind=''){return el('button',{class:kind,onclick:fn},text);}
function line(text){return el('p',{class:'muted'},text);}
function field(label,name,value='',type='text'){return el('label',{},label,el('input',{name,type,value}));}
function error(e){if(status){status.textContent=e?.message||String(e);status.className='warn';}}
async function call(a,data={}){
 const r=await fetch(apiUrl+'?a='+encodeURIComponent(a),{
   method:'POST',credentials:'include',headers:{'Content-Type':'application/json',...(csrf?{'X-CSRF':csrf}:{})},body:JSON.stringify(data)
 });
 let v;try{v=await r.json();}catch{throw Error('API მიუწვდომელია ან JSON არ დააბრუნა');}
 if(!r.ok){const e=Error(v.error||'სერვერის შეცდომა '+r.status);e.status=r.status;throw e;}
 return v;
}
async function refresh(){
 try{const m=await call('me');account=m.user;csrf=m.csrf||csrf;activeUser=m;renderTop();return m;}
 catch(e){error(e);renderTop();return null;}
}
function renderTop(){
 const bar=root.getElementById('toolbar');bar.replaceChildren();
 const who=account?(activeUser?.profile?.display||'კაბინეტი'):'სტუმარი';
 bar.append(el('span',{class:'indicator'},who));
 const room=selfScript?.dataset.room;   /* data-room="../workspace.html": the new site frame — the workspace room instead of the old panel */
 if(room){const go=()=>{location.href=account?new URL(room,location.href).href:new URL('../index.html?next=workspace.html',selfScript.src).href};
   bar.append(button('🔔'+(activeUser?.unread?' '+activeUser.unread:''),go));bar.append(button(account?'🏠 სამუშაო ოთახი':'👤 შესვლა',go));}
 else{bar.append(button('🔔'+(activeUser?.unread?' '+activeUser.unread:''),()=>show('notifications')));
 bar.append(button('👤 კაბინეტი',()=>show(account?'home':'login')));}
 if(editor)bar.append(button('☁ შენახვა',()=>saveCurrent().catch(e=>{error(e);window.alert(e.message)})));
}
function clear(){content.replaceChildren();status.textContent='';status.className='warn';}
function open(){overlay.hidden=false;}
function close(){overlay.hidden=true;}
function show(page='home'){
 open();clear();activeSpace=null;
 const title=root.getElementById('title');title.textContent=page==='login'?'შესვლა / რეგისტრაცია':'SNARK · პირადი კაბინეტი';
 if(page==='login')return loginView();
 if(!account)return loginView();
 if(page==='home')return homeView();
 if(page==='profile')return profileView();
 if(page==='contacts')return contactsView();
 if(page==='spaces')return spacesView();
 if(page==='notifications')return notificationsView();
 if(page==='drawings')return drawingsView();
}
/* one sign-in panel for the whole site: the landing page's own panel, shown here in a window.
   Same site, so the session cookie it sets is the editors' session too. */
const loginUrl=selfScript?.dataset.login||new URL('../index.html?embed=login',selfScript.src).href;
function loginView(){
 const frame=el('iframe',{title:'SNARK'});frame.src=loginUrl;
 frame.style.cssText='display:block;width:100%;height:min(480px,74vh);border:0;background:#eef1f5';
 content.append(frame);
}
window.addEventListener('message',async ev=>{
 if(ev.origin!==location.origin||!ev.data||ev.data.snark!=='login-ok')return;
 await refresh();if(account){close();resumeSave();}
});
function resumeSave(){const fn=pendingSave;pendingSave=null;if(fn)fn();}
function requireAccount(fn){
 if(account){if(typeof fn==='function')fn();return true;}
 pendingSave=typeof fn==='function'?fn:null;
 show('login');return false;
}
function homeView(){
 content.append(el('h3',{},'მოგესალმებით, '+(activeUser?.profile?.display||'ბატონო')));
 const bar=el('div',{class:'bar'});
 for(const [name,page] of [['პროფილი','profile'],['კონტაქტები','contacts'],['ჯგუფები და თემები','spaces'],['შეტყობინებები','notifications'],['ჩემი ნახაზები','drawings']])bar.append(button(name,()=>show(page)));
 content.append(bar,line('ბალანსი: $'+(activeUser?.balance??'—')));
 content.append(button('გასვლა',async()=>{try{await call('logout');account=null;csrf='';activeUser=null;await refresh();show('login');}catch(e){error(e);}}));
}
async function profileView(){
 content.append(button('← კაბინეტი',()=>show('home')),el('h3',{},'ჩემი პროფილი'));
 try{
  const p=(await call('profile_get')).profile;
  const form=el('form');
  for(const [name,label] of [['name','სახელი'],['surname','გვარი'],['location','ადგილმდებარეობა'],['about','რამდენიმე სიტყვა თქვენ შესახებ']])form.append(field(label,name,p[name]||''));
  form.append(el('button',{class:'primary',type:'submit'},'შენახვა'));
  form.addEventListener('submit',async ev=>{ev.preventDefault();const data=Object.fromEntries(new FormData(form));try{await call('profile_save',data);await refresh();status.textContent='პროფილი შენახულია';status.className='success';}catch(e){error(e);}});
  content.append(form);
 }catch(e){error(e);}
}
async function contactsView(){
 content.append(button('← კაბინეტი',()=>show('home')),el('h3',{},'ჩემი კონტაქტები'));
 content.append(line('თითო კონტაქტს აქვს საკუთარი დამალვის ჩამრთველი. დამალული კონტაქტის გაზიარება შეიძლება კონკრეტულ ანგარიშთან.'));
 try{
  const result=await call('contacts_get');let items=result.items;
  const list=el('div');const redraw=()=>{list.replaceChildren();for(const item of items){
    const row=el('div',{class:'row'});
    const typ=field('ტიპი (email, phone, Viber...)','type',item.type);const val=field('მნიშვნელობა','value',item.value);
    const hidden=el('label',{class:'checkline'},el('input',{type:'checkbox',checked:!!item.hidden}),'დამალული');
    const share=field('ვისთან გავაზიარო (ანგარიშის ID)','recipient','');
    const controls=el('div',{class:'bar'},button('გაზიარება',()=>shareItem(item,share.querySelector('input').value,true)),button('ნებართვის გაუქმება',()=>shareItem(item,share.querySelector('input').value,false)),button('წაშლა',()=>{items=items.filter(x=>x!==item);redraw();}));
    row.append(typ,val,hidden,share,controls);
    row.extract=()=>({...item,type:typ.querySelector('input').value,value:val.querySelector('input').value,hidden:hidden.querySelector('input').checked});
    list.append(row);
  }};
  const shareItem=async(item,to,allow)=>{try{if(!item.id)throw Error('ჯერ შეინახეთ ახალი კონტაქტი');await call('contact_share',{item:item.id,to,allow});status.textContent=allow?'გაზიარებულია':'ნებართვა გაუქმებულია';status.className='success';}catch(e){error(e);}};
  redraw();content.append(list,el('div',{class:'bar'},
    button('+ კონტაქტი',()=>{items.push({type:'',value:'',hidden:true});redraw();}),
    button('შენახვა',async()=>{try{await call('contacts_save',{items:[...list.children].map(x=>x.extract())});status.textContent='შენახულია';status.className='success';show('contacts');}catch(e){error(e);}} ,'primary')));
 }catch(e){error(e);}
}
async function spacesView(){
 content.append(button('← კაბინეტი',()=>show('home')),el('h3',{},'პროფესიული სივრცეები'));
 const create=el('form',{},field('ახალი სივრცე','title'),el('button',{type:'submit'},'შექმნა'));
 create.addEventListener('submit',async ev=>{ev.preventDefault();try{await call('space_create',{title:create.querySelector('input').value});show('spaces');}catch(e){error(e);}});
 content.append(create);await renderSpaces();
}
async function renderSpaces(){
 try{
  const data=await call('space_list');
  const box=el('div');
  for(const s of data.spaces){box.append(el('div',{class:'row'},
    el('strong',{},s.title+' · '+s.members+' მონაწილე'),
    el('div',{class:'bar'},s.member?button('თემები',()=>threadsView(s)):button('შეუერთდი',async()=>{try{await call('space_join',{space:s.id});show('spaces');}catch(e){error(e);}}))));}
  content.append(box);
 }catch(e){error(e);}
}
async function threadsView(space){
 clear();activeSpace=space;content.append(button('← სივრცეები',()=>show('spaces')),el('h3',{},space.title));
 const form=el('form',{},field('თემის სახელი','title'),el('label',{},'პირველი შეტყობინება',el('textarea',{name:'text'})),el('button',{type:'submit'},'თემის შექმნა'));
 form.addEventListener('submit',async ev=>{ev.preventDefault();try{const r=await call('thread_create',{space:space.id,title:form.elements.title.value,text:form.elements.text.value});threadView(r.id);}catch(e){error(e);}});
 content.append(form);
 try{
  const r=await call('thread_list',{space:space.id});
  for(const t of r.threads)content.append(el('div',{class:'row'},button(t.title+' ('+t.messages+')',()=>threadView(t.id))));
 }catch(e){error(e);}
}
async function threadView(id){
 clear();activeThread=id;content.append(button('← თემები',()=>activeSpace?threadsView(activeSpace):show('spaces')));
 try{
  const t=await call('thread_get',{thread:id});
  content.append(el('h3',{},t.title));
  for(const msg of t.messages)content.append(el('div',{class:'row'},el('strong',{},msg.author+' · '+msg.at),el('p',{},msg.text)));
  const form=el('form',{},el('label',{},'პასუხი',el('textarea',{name:'text'})),el('button',{type:'submit'},'გაგზავნა'));
  form.addEventListener('submit',async ev=>{ev.preventDefault();try{await call('message_add',{thread:id,text:form.elements.text.value});threadView(id);}catch(e){error(e);}});
  content.append(form);
 }catch(e){error(e);}
}
async function notificationsView(){
 content.append(button('← კაბინეტი',()=>show('home')),el('h3',{},'შეტყობინებები'));
 try{const r=await call('notifications');
  content.append(button('ყველას წაკითხულად მონიშვნა',async()=>{try{await call('notifications_read',{ids:'all'});await refresh();show('notifications');}catch(e){error(e);}}));
  for(const n of r.items)content.append(el('div',{class:'row'},
    button((n.read?'':'● ')+(n.title||n.category||'შეტყობინება')+' · '+n.at,()=>n.thread?threadView(n.thread):undefined)));
 }catch(e){error(e);}
}
async function drawingsView(){
 content.append(button('← კაბინეტი',()=>show('home')),el('h3',{},'ჩემი ნახაზები'));
 try{
  const r=await call('drawing_list');
  if(!r.drawings.length)content.append(line('ჯერ არაფერია შენახული.'));
  for(const d of r.drawings)content.append(el('div',{class:'row'},el('strong',{},d.title),
    el('div',{class:'muted'},d.size+' ბაიტი · '+d.updated),
    el('div',{class:'bar'},button('გახსნა / ექსპორტი',async()=>{try{
      const f=await call('drawing_get',{id:d.id});
      if(f.external)throw Error('გარე საცავი: '+f.ref);
      if(editor && typeof editor.deserialize==='function' && takes(f.format)){
        const u=await unpacked(f);await editor.deserialize(u.text,f.title);close();return;
      }
      const blob=new Blob([f.content_b64?(await filesLoad(),window.SnarkFiles.bytes(f.content_b64)):f.content],{type:'application/octet-stream'});
      const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=f.title+(f.content_b64?'.snark':'.'+(f.format||'snark'));a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
    }catch(e){error(e);}}),button('წაშლა',async()=>{if(!confirm('წავშალოთ ეს ნახაზი?'))return;try{await call('drawing_delete',{id:d.id});show('drawings');}catch(e){error(e);}}))));
 }catch(e){error(e);}
}
async function saveDrawing({title='Untitled',format='snark',content}){
 if(!account){requireAccount(()=>saveDrawing({title,format,content}));return {saved:false,reason:'login-required'};}
 try{const r=await call('drawing_save',{title,format,content:typeof content==='string'?content:JSON.stringify(content)});return {saved:true,id:r.id};}
 catch(e){error(e);throw e;}
}
function mount(target){
 if(host)return;
 host=typeof target==='string'?document.querySelector(target):target;
 if(!host)throw Error('SNARK cabinet mount target not found');
 root=host.attachShadow({mode:'open'});
 root.append(el('style',{},style));
 const toolbar=el('div',{class:'toolbar',id:'toolbar'});
 overlay=el('div',{class:'overlay'});overlay.hidden=true;
 const panel=el('section',{class:'panel'});panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
 const head=el('div',{class:'head'},el('h2',{id:'title'},'SNARK'),button('✕',close));
 content=el('div');status=el('p',{class:'warn'});
 panel.append(head,content,status);overlay.append(panel);root.append(toolbar,overlay);
 renderTop();
 overlay.addEventListener('click',ev=>{if(ev.target===overlay)close();});
 /* keys typed in the cabinet stay in the cabinet: the editors listen on window and read
    document.activeElement, which is this host and not the input inside the shadow root,
    so without this the letters typed into e-mail/password become editor commands */
 for(const t of ['keydown','keyup','keypress'])host.addEventListener(t,ev=>{
   if(t==='keydown'&&ev.key==='Escape')close();
   ev.stopPropagation();
 });
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close();});
 refresh();
}
/* the file window (files/files.js, SVAR File Manager) inside the editor: Open and Save go through it.
   cur = the cloud drawing this editor has open (only one of its own format): "Save" writes over it, "Save As" makes a new one */
let cur=null;
const filesBase=new URL('../files/',selfScript.src).href;
function filesLoad(){return filesLoad.p||(filesLoad.p=new Promise((ok,no)=>{
  const l=document.createElement('link');l.rel='stylesheet';l.href=filesBase+'files.css?v=13';document.head.append(l);
  const sc=document.createElement('script');sc.src=filesBase+'files.js?v=13';sc.onload=ok;sc.onerror=()=>{filesLoad.p=null;no(Error('ფაილების ფანჯარა ვერ ჩაიტვირთა'))};document.head.append(sc);}))}
async function signedIn(){if(!account)await refresh();if(!account){await new Promise(r=>requireAccount(r));if(!account)throw Error('შესვლა საჭიროა');}}
async function filesDialog(o){await signedIn();await filesLoad();return window.SnarkFiles.dialog({call,lang:'ka',thumbBase:apiUrl,...o});}
/* the Snark container: the drawing goes to the site as a ZIP — manifest.json (the passport), the part, thumb.webp (drawn by the editor, unseen) */
const partName=fmt=>fmt==='snark3d-state'?'3d.json':fmt==='snark2d'?'2d.json':'part.json';
function summaryOf(text){try{const d=JSON.parse(text),k={};if(!Array.isArray(d.objs))return null;
  for(const o of d.objs){if(!o||typeof o!=='object')continue;const nm=typeof o.name==='string'&&/^([A-Za-z]+)_\d+$/.exec(o.name);   /* RECT_1, HOLE_2 → RECT, HOLE */
    if(nm){k[nm[1]]=(k[nm[1]]||0)+1;continue}for(const f of ['kind','type','t','shape'])if(typeof o[f]==='string'&&o[f].length<=24){k[o[f]]=(k[o[f]]||0)+1;break}}
  return {objects:d.objs.length,kinds:k}}catch(e){return null}}
function authorName(){const p=activeUser&&activeUser.profile||{},n=((p.name||'')+' '+(p.surname||'')).trim();return n||(account&&account.email)||''}
async function packed(format,text,{title='',thumb=null,created=null}={}){
  await filesLoad();
  const now=new Date().toISOString(),part=partName(format);
  const manifest={format:'snark',version:1,kind:format==='snark3d-state'?'3d':format==='snark2d'?'2d':'other',editor:(editor&&editor.name)||format,
    title,author:authorName(),units:'mm',created:created||now,modified:now,parts:[{name:part,type:format}],thumb:thumb?'thumb.webp':null,summary:summaryOf(text)};
  return window.SnarkFiles.pack({manifest,parts:{[part]:text},thumb});
}
/* what the site gave back → the text of the part (old files: the text itself) and the passport */
async function unpacked(f){
  if(!f.content_b64)return {text:f.content,manifest:null};
  await filesLoad();const u=window.SnarkFiles.unpack(f.content_b64),names=Object.keys(u.parts);
  const want=u.manifest&&Array.isArray(u.manifest.parts)&&u.manifest.parts[0]&&u.manifest.parts[0].name;
  return {text:u.parts[want]||u.parts[names[0]]||'',manifest:u.manifest};
}
async function thumbOf(){try{return editor&&typeof editor.thumb==='function'?await editor.thumb():null}catch(e){return null}}   /* no picture is no reason not to save */
/* Open from Cloud: the window, then the chosen drawing into the editor */
async function openCloud(o={}){
  if(!editor)return null;
  const pick=await filesDialog({mode:'open',accept:o.accept||[editor.format,...(editor.accepts||[])]});
  if(!pick)return null;
  const f=await call('drawing_get',{id:pick.id});
  if(f.external||(!f.content&&!f.content_b64))throw Error('ეს ფაილი გარე საცავშია');
  const u=await unpacked(f);
  await editor.deserialize(u.text,pick.name);
  cur=(f.format===editor.format)?{id:pick.id,title:pick.name,created:u.manifest&&u.manifest.created||null}:null;   /* a 3D part opened in 2D is not overwritten by a 2D drawing */
  return {id:pick.id,title:pick.name,format:f.format};
}
/* Save to Cloud: over the open cloud drawing; the first time (or Save As) through the window */
async function saveCurrent(as){
  if(!editor)return null;
  await signedIn();
  const value=await editor.serialize();
  const content=typeof value==='string'?value:JSON.stringify(value);
  const thumb=await thumbOf();
  if(cur&&!as){const b=await packed(editor.format,content,{title:cur.title,thumb,created:cur.created});await call('drawing_update',{id:cur.id,format:editor.format,content_b64:b});return {saved:true,id:cur.id,title:cur.title,over:true};}
  const pick=await filesDialog({mode:'save',accept:[editor.format],name:cur?cur.title:(editor.title?editor.title():'')});
  if(!pick)return null;
  const b=await packed(editor.format,content,{title:pick.name,thumb});
  let id;
  if(pick.existing){await call('drawing_update',{id:pick.existing,format:editor.format,content_b64:b});id=pick.existing;}
  else id=(await call('drawing_save',{title:pick.name,format:editor.format,content_b64:b,folder:pick.folder})).id;
  cur={id,title:pick.name,created:new Date().toISOString()};
  return {saved:true,id,title:pick.name,folder:pick.folder};
}
const saveCurrentAs=()=>saveCurrent(true);
/* other content than the editor's drawing (the 2D editor's 3D part): through the window, the open drawing stays as it is */
async function saveContent({format,content,name}){
  const pick=await filesDialog({mode:'save',accept:[format],name:name||''});
  if(!pick)return null;
  const b=await packed(format,content,{title:pick.name});
  if(pick.existing){await call('drawing_update',{id:pick.existing,format,content_b64:b});return {saved:true,id:pick.existing,title:pick.name};}
  const r=await call('drawing_save',{title:pick.name,format,content_b64:b,folder:pick.folder});
  return {saved:true,id:r.id,title:pick.name,folder:pick.folder};
}
const forgetCloud=()=>{cur=null};   /* New, or a file opened from the disk: the next Save asks again */
/* the editor opens its own format, and those it says it accepts (the 2D editor opens 3D SNARK parts, to unfold them) */
const takes=fmt=>!!editor&&(fmt===editor.format||(Array.isArray(editor.accepts)&&editor.accepts.includes(fmt)));
function registerEditor(adapter){
  if(!adapter || typeof adapter.serialize!=='function' || !adapter.format)throw Error('Invalid SNARK editor adapter');
  editor=adapter;if(root)renderTop();
  autoOpen();
}
/* ?open=<drawing id> (from the workspace's "My files"): load that drawing into this editor once */
async function autoOpen(){
  const id=new URLSearchParams(location.search).get('open');
  if(!id||!/^\d+$/.test(id)||!editor)return;
  history.replaceState(null,'',location.pathname);
  try{if(!account)await refresh();if(!account)return;
    const f=await call('drawing_get',{id:+id});
    if(f.external||(!f.content&&!f.content_b64))return;
    if(takes(f.format||f.meta?.format)){const u=await unpacked(f);await editor.deserialize(u.text,f.title);cur=(f.format===editor.format)?{id:+id,title:f.title,created:u.manifest&&u.manifest.created||null}:null;}
  }catch(e){error(e);}
}
window.SNARKCabinet={mount,refresh,requireAccount,saveDrawing,show,call,registerEditor,saveCurrent,saveCurrentAs,saveContent,openCloud,forgetCloud,cloudFile:()=>cur,getUser:()=>account,isGuest:()=>!account};
})();
