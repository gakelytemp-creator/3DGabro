// Browser end-to-end (Playwright): guest -> cloud save -> register -> reload -> open -> the scene is back, in the 2D and 3D editors;
// also: letters typed in the cabinet form must not reach the editor. TEST server only (dev data).
const {chromium}=require(process.env.PLAYWRIGHT||'playwright');
const BASE=process.env.SNARK_BASE||'http://127.0.0.1:8088/';
// three.js for the 3D page is served from a local npm folder when the CDN is not reachable:
const NPM=process.env.SNARK_NPM||'/tmp/full/npm/node_modules';
(async()=>{const b=await chromium.launch();
async function run(label,page,makeScene,sceneState){
  const ctx=await b.newContext({viewport:{width:1400,height:850}});const p=await ctx.newPage();
  await p.route('https://cdn.jsdelivr.net/npm/**',r=>{const u=new URL(r.request().url());const m=u.pathname.match(/^\/npm\/(three-bvh-csg|three-mesh-bvh|three)@[^/]+\/(.*)$/);if(!m)return r.abort();return r.fulfill({path:NPM+'/'+m[1]+'/'+m[2],contentType:'text/javascript'})});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  p.on('dialog',async d=>{if(d.type()==='prompt')await d.accept('part-'+label);else await d.accept()});
  await p.addInitScript(()=>{localStorage.setItem('snark00.geminiKey','TEST');window.SNARK_NOANIM=true});
  await p.goto(BASE+page);await p.waitForTimeout(2500);
  await makeScene(p);const before=await sceneState(p);
  const host=p.locator('#snark-cabinet-block');
  console.log(`\n== ${label}: guest bar has save button:`,await host.getByText('☁ შენახვა').count());
  await host.getByText('☁ შენახვა').click();await p.waitForTimeout(400);
  // register in the form; count scene objects before/after typing to see if keystrokes leak into the editor
  const n0=await sceneState(p);
  await host.getByText('რეგისტრაცია',{exact:true}).click();
  await host.locator('input[name=email]').fill('');await host.locator('input[name=email]').click();
  await p.keyboard.type(`q${label}w${Date.now()}@example.org`);await host.locator('input[name=password]').click();await p.keyboard.type('qwe-long-password-123 l');
  const n1=await sceneState(p);
  console.log('keys typed in the form changed the scene?',n0!==n1,'\n  before:',n0.slice(0,120),'\n  after :',n1.slice(0,120));
  await host.getByText('გაგრძელება').click();await p.waitForTimeout(1500);
  console.log('after register, name shown:',await host.getByText('ბატონო').count());await p.screenshot({path:`./${label}_reg.png`});
  // reload: empty scene, then open from the cabinet
  await p.reload();await p.waitForTimeout(2500);
  const empty=await sceneState(p);
  await host.getByText('👤 კაბინეტი').click();await p.waitForTimeout(400);await host.getByText('ჩემი ნახაზები').click();await p.waitForTimeout(600);
  const listed=await host.getByText('part-'+label).count();console.log('drawing listed:',listed);
  await host.getByText('გახსნა / ექსპორტი').first().click();await p.waitForTimeout(1200);
  const after=await sceneState(p);
  console.log('scene restored exactly:',after===before,' (empty after reload:',empty!==before,')');
  if(after!==before)console.log('  saved :',before.slice(0,200),'\n  loaded:',after.slice(0,200));
  await p.screenshot({path:`./${label}.png`});
  console.log('page errors:',errs);await ctx.close();
}
await run('2d','Snark-2D/Snark2D_44.html',
  async p=>p.evaluate(()=>{const S=SNARK_SCENE;S.cmd('RECT(174,50,25)');S.cmd('CIRCLE(25)');S.cmd('POSITION(62,0)');S.cmd('TOOL');S.cmd('DESELECT')}),
  async p=>p.evaluate(()=>JSON.stringify(SNARK_SCENE._debug.OBJ.map(o=>[o.name,o.kind,o.x,o.y,o.w,o.h,o.r,!!o.tool]))));
await run('3d','Snark_relis_75.html',
  async p=>{await p.evaluate(()=>{try{SNARK_SCENE.cmd('OBJECT ADD CUBE(40,30,20)');SNARK_SCENE.cmd('OBJECT ADD CYLINDER(20,50)');SNARK_SCENE.cmd('MOVE(60,0,0)')}catch(e){}})},
  async p=>p.evaluate(()=>{try{const s=JSON.parse(SNARK_SCENE.exportState());return JSON.stringify(s.objs)}catch(e){return 'ERR '+e.message}}));
await b.close()})();
