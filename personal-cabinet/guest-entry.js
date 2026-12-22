/* SNARK guest-first account gate. Integrate with any editor using SNARKAccount.requireLogin(). */
(function () {
  'use strict';
  if (window.SNARKAccount) return;
  const script = document.currentScript;
  const api = script?.dataset.api || new URL('./personal-cabinet/api/api.php', location.href).href;
  const googleClientId = script?.dataset.googleClientId || '';
  let me = {user:null,csrf:null}, afterLogin = null;
  const css = `
  .snk-access{display:inline-flex;gap:8px;align-items:center;font:13px system-ui,Arial,sans-serif}
  .snk-access button,.snk-modal button{cursor:pointer;font:inherit}
  .snk-access button{color:#e6eef5;background:#253747;border:1px solid #52697b;border-radius:8px;padding:9px 13px}
  .snk-access button:hover{border-color:#ffab45}
  .snk-status{color:#b8cad5;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .snk-overlay{position:fixed;inset:0;background:#000b;display:grid;place-items:center;z-index:2147483600;padding:16px}
  .snk-modal{width:min(420px,100%);background:#192732;color:#edf4fa;border:1px solid #52687b;border-radius:12px;padding:24px;font:14px/1.55 system-ui,Arial,sans-serif;box-shadow:0 20px 80px #0009}
  .snk-modal h2{font-size:23px;margin:0 0 12px}.snk-modal p{color:#bdcbd6}
  .snk-modal-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}
  .snk-modal button{background:#304558;color:white;border:1px solid #698094;border-radius:8px;padding:9px 13px}
  .snk-modal button.snk-primary{background:#eaa34a;border-color:#eaa34a;color:#17232c;font-weight:700}
  .snk-modal button:disabled{opacity:.55;cursor:default}.snk-modal small{display:block;color:#ffbf85;margin-top:12px}
  `;
  document.head.append(Object.assign(document.createElement('style'),{textContent:css}));

  async function request(action, data={}) {
    const r = await fetch(api+'?a='+encodeURIComponent(action), {
      method:'POST', credentials:'include', headers:{'Content-Type':'application/json',...(me.csrf?{'X-CSRF':me.csrf}:{})},
      body:JSON.stringify(data)
    });
    const v=await r.json(); if(!r.ok) throw Error(v.error||'შესვლა ვერ შესრულდა'); return v;
  }
  function renderStatus() {
    document.querySelectorAll('[data-snark-status]').forEach(el=>el.textContent=
      me.user?(me.profile?.display||'ანგარიში'):'სტუმარი');
  }
  async function refresh() {
    try {me=await request('me');renderStatus();}
    catch(e) {me={user:null,csrf:null};renderStatus();}
    return me;
  }
  function closeModal() {document.querySelector('.snk-overlay')?.remove();}
  function showDialog(mode='save') {
    closeModal();
    const overlay=document.createElement('div');overlay.className='snk-overlay';
    const dialog=document.createElement('section');dialog.className='snk-modal';
    dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    const title=document.createElement('h2');title.textContent= mode==='save'?'პროექტის შენახვა':'SNARK-ში შესვლა';
    const description=document.createElement('p');
    description.textContent= mode==='save'
      ?'თქვენ მუშაობთ სტუმრად. პროექტის SNARK-ის ანგარიშში შესანახად საჭიროა შესვლა ან რეგისტრაცია, რათა ვიცოდეთ, ვის ეკუთვნის ნახაზი. მანამდე შეგიძლიათ მუშაობა გააგრძელოთ.'
      :'შეგიძლიათ რედაქტორებში სტუმრად იმუშაოთ. ანგარიში მხოლოდ თქვენი პროექტების SNARK-ში შესანახად დაგჭირდებათ.';
    const actions=document.createElement('div');actions.className='snk-modal-actions';
    const guest=document.createElement('button');guest.textContent='განაგრძე სტუმრად';
    guest.addEventListener('click',closeModal);actions.append(guest);
    const login=document.createElement('button');login.textContent='Google-ით შესვლა';login.className='snk-primary';
    const error=document.createElement('small');error.hidden=true;
    if (!googleClientId) {
      login.disabled=true;error.hidden=false;error.textContent='Google შესვლა ამ გვერდზე ჯერ არ არის გამართული. სამუშაო სტუმრად შეგიძლიათ.';
    } else login.addEventListener('click',async()=>{
      try {
        login.disabled=true;
        const token=await new Promise((resolve,reject)=>{
          if(!window.google?.accounts?.id) return reject(Error('Google სერვისი ვერ ჩაიტვირთა'));
          window.google.accounts.id.initialize({client_id:googleClientId,callback:r=>r.credential?resolve(r.credential):reject(Error('Google ვერ ადასტურებს შესვლას'))});
          window.google.accounts.id.prompt(note=>{if(note.isNotDisplayed?.()||note.isSkippedMoment?.())reject(Error('Google შესვლის ფანჯარა მიუწვდომელია'));});
        });
        me=await request('login_google',{id_token:token});await refresh();
        closeModal(); const fn=afterLogin;afterLogin=null;if(fn)fn();
      } catch(e){error.hidden=false;error.textContent=e.message;login.disabled=false;}
    });
    actions.append(login);dialog.append(title,description,actions,error);overlay.append(dialog);
    overlay.addEventListener('click',e=>{if(e.target===overlay)closeModal();});
    document.addEventListener('keydown',function esc(e){if(e.key==='Escape'){closeModal();document.removeEventListener('keydown',esc);}});
    document.body.append(overlay);guest.focus();
  }
  function requireLogin(next) {
    if(me.user){if(typeof next==='function')next();return true;}
    afterLogin=typeof next==='function'?next:null;showDialog('save');return false;
  }
  function mount(target) {
    const host=typeof target==='string'?document.querySelector(target):target;
    if(!host)return;
    const bar=document.createElement('div');bar.className='snk-access';
    const status=document.createElement('span');status.dataset.snarkStatus='';status.className='snk-status';
    const button=document.createElement('button');button.textContent='კაბინეტი / შესვლა';
    button.addEventListener('click',()=>{if(me.user)showDialog('login');else showDialog('login');});
    bar.append(status,button);host.append(bar);renderStatus();
  }
  window.SNARKAccount={mount,refresh,requireLogin,showLogin:()=>showDialog('login'),isGuest:()=>!me.user,getUser:()=>me.user,request};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>refresh());
  else refresh();
})();
