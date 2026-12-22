/* SNARK personal cabinet: standalone drop-in component. No framework, no globals except SNARKCabinet. */
(() => {
'use strict';
if (window.SNARKCabinet) return;
const selfScript=document.currentScript;
const apiUrl=selfScript?.dataset.api || new URL('./api/api.php',selfScript.src).href;
const googleId=selfScript?.dataset.googleClientId||'';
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
 if(!r.ok)throw Error(v.error||'სერვერის შეცდომა '+r.status);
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
 bar.append(button('🔔'+(activeUser?.unread?' '+activeUser.unread:''),()=>show('notifications')));
 bar.append(button('👤 კაბინეტი',()=>show(account?'home':'login')));
 if(editor)bar.append(button('☁ შენახვა',saveCurrent));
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
function loginView(){
 content.append(line('რედაქტორებში მუშაობა შეგიძლიათ რეგისტრაციის გარეშეც. SNARK-ის ანგარიშზე ნახაზის შესანახად შესვლა დაგჭირდებათ.'));
 content.append(button('განაგრძე სტუმრად',close));
 const tabs=el('div',{class:'tabs'});
 const form=el('form');
 const title=el('h3',{},'ელფოსტით შესვლა');
 let mode='login';
 const loginTab=button('შესვლა',()=>setMode('login'));
 const regTab=button('რეგისტრაცია',()=>setMode('register'));
 function setMode(m){mode=m;title.textContent=m==='login'?'ელფოსტით შესვლა':'ახალი ანგარიშის შექმნა';}
 tabs.append(loginTab,regTab);
 const email=field('ელფოსტა','email','','email');
 const pass=field('პაროლი (რეგისტრაციისთვის მინიმუმ 12 სიმბოლო)','password','','password');
 pass.querySelector('input').required=true;email.querySelector('input').required=true;
 const go=el('button',{class:'primary',type:'submit'},'გაგრძელება');
 form.append(title,email,pass,go);
 form.addEventListener('submit',async ev=>{
   ev.preventDefault();go.disabled=true;
   try{
     const r=await call(mode==='register'?'register':'login_password',{
       email:email.querySelector('input').value,password:pass.querySelector('input').value});
     csrf=r.csrf;await refresh();close();resumeSave();
   }catch(e){error(e);}finally{go.disabled=false;}
 });
 content.append(tabs,form);
 if(googleId){
   const slot=el('div');content.append(el('h3',{},'ან Google-ით შესვლა'),slot);
   if(window.google?.accounts?.id){
     window.google.accounts.id.initialize({client_id:googleId,callback:async r=>{
       try{const u=await call('login_google',{id_token:r.credential});csrf=u.csrf;await refresh();close();resumeSave();}
       catch(e){error(e);}
     }});
     window.google.accounts.id.renderButton(slot,{theme:'outline',size:'large',text:'signin_with'});
   }else content.append(line('Google-ის ბიბლიოთეკა ვერ ჩაიტვირთა; ელფოსტით შესვლა მუშაობს.'));
 }
 content.append(line('ელფოსტის დადასტურება და პაროლის აღდგენა საპილოტე ვერსიაში ჯერ არ არის ჩართული.'));
}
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
      if(editor && typeof editor.deserialize==='function' && f.format===editor.format){
        await editor.deserialize(f.content);close();return;
      }
      const blob=new Blob([f.content],{type:'application/octet-stream'});
      const url=URL.createObjectURL(blob);const a=el('a');a.href=url;a.download=f.title+'.'+(f.format||'snark');a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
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
async function saveCurrent(){
  if(!editor)return;
  if(!account){requireAccount(()=>saveCurrent());return;}
  try{
    const value=await editor.serialize();
    const content=typeof value==='string'?value:JSON.stringify(value);
    const name=window.prompt('ნახაზის სახელი','Untitled');
    if(name===null)return;
    if(!name.trim())throw Error('ნახაზის სახელი აუცილებელია');
    const r=await call('drawing_save',{title:name.trim(),format:editor.format,content});
    if(!overlay.hidden)show('drawings');
    else window.alert('SNARK-ში შენახულია: '+r.id);
  }catch(e){error(e);window.alert(e.message);}
}
function registerEditor(adapter){
  if(!adapter || typeof adapter.serialize!=='function' || !adapter.format)throw Error('Invalid SNARK editor adapter');
  editor=adapter;if(root)renderTop();
}
window.SNARKCabinet={mount,refresh,requireAccount,saveDrawing,show,call,registerEditor,saveCurrent,getUser:()=>account,isGuest:()=>!account};
})();
