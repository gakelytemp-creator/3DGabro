/* ═══════════ v81: DEMO — "show me how": the editor does it, says what it does, and can be paused ═══════════
   A demo is a list of steps {say, cmd, how}. say = what is spoken/written, cmd = the command that is run (the very
   same line you could type), how = how you would say it by voice (if absent, templates(cmd) is asked).
   DEMO.RUN(bolt) · DEMO.RUN(bolt4) · DEMO.PAUSE · DEMO.NEXT (one step) · DEMO.PLAY · DEMO.STOP · DEMO.LIST · DEMO.STEPS(bolt) */
/* a demo = steps {say, cmd (one line or a list run one after the other), how}. {DRILL} {LOWER} {UPPER} = names of what was really made */
const demoHoles = holes => {
  const st = [
    { say: 'ვიწყებთ სუფთა სცენით. თუ რამე გქონდა, UNDO დაგიბრუნებს.', cmd: 'CLEAR.SCENE;', how: ['სცენა გაასუფთავე'] },
    { say: 'ავიღოთ კუბი.', cmd: 'OBJECT.ADD.CUBE(60, 60, 60);', how: ['კუბი შემოიტანე', 'კუბი 60'] },
    { say: 'დავაბრტყელოთ: ათი მილიმეტრის ფირფიტა, და იატაკზე დავდოთ.', cmd: ['OBJECT.SIZE.{FIRST}(60, 60, 10);', 'OBJECT.PLACE.{FIRST}(0, 0, 5);', 'OBJECT.EDGE.{FIRST}(ROUND, 2);'], how: ['გააბრტყელე ათ მილიმეტრამდე', 'დასვი ნულ ნულ ხუთზე', 'კიდეები ორ მილიმეტრზე მოამრგვალე'] },
    { say: 'ფირფიტას ვამრავლებ: ასლს ზემოდან ვადებ, ახლა ორი ფირფიტა გვაქვს.', cmd: 'OBJECT.COPY.{FIRST}(0, 0, 10);', how: ['დააკოპირე და ათით ზემოთ აწიე'] }
  ];
  holes.forEach(([x, y], n) => st.push({ say: n ? null : 'ვხვრეტ ' + holes.length + ' ხვრელს, ⌀9 მმ. ბურღი ცილინდრია: ინსტრუმენტად ვხდი, რომ ფირფიტებში გაიაროს, ადგილზე ვდებ და ორივე ფირფიტას ვჭრი. იგივეს გავიმეორებ ყველა ხვრელზე.',
    cmd: ['OBJECT.ADD.CYLINDER(9, 40);', 'OBJECT.EDGE.{DRILL}(ROUND, 2);', 'OBJECT.CONDITION.TOOL({DRILL});', `OBJECT.PLACE.{DRILL}(${x}, ${y}, 10);`, 'OBJECT.CUT.{DRILL}({LOWER});', 'OBJECT.CUT.{DRILL}({UPPER});'],
    how: ['ცილინდრი შემოიტანე ცხრა ორმოცი', 'კიდეები ორ მილიმეტრზე მოამრგვალე', 'გახადე ინსტრუმენტად', `დასვი ${x} ${y} ათზე`, 'ბურღით გახვრიტე ქვედა ფირფიტა', 'ბურღით გახვრიტე ზედა ფირფიტა'], hold: 300 }));
  holes.forEach(([x, y], n) => st.push({
    say: n ? null : 'ხვრელები მზადაა. ბოლტებს მაღაზიიდან ავიღებდით, მაღაზია ჯერ არ არის, ამიტომ რიცხვებს სტანდარტების ცხრილიდან ვიღებ: ISO 4017, M8, სიგრძე 35. ბოლტი ზემოდან ჩამოვარდება ხვრელში, ქვემოდან ამოდის ბრტყელი შაიბა, გროვერის შაიბა და ქანჩი, და ქანჩი ბრუნვით იჭერება. იგივე იქნება ყველა ბოლტზე.',
    cmd: [`PART.BOLT(ISO4017, M8, 35, AT, ${x}, ${y}, -15, FLY, 70, FALL);`, `PART.WASHER(ISO7089, M8, AT, ${x}, ${y}, -1.6, FLY, -50);`, `PART.WASHER(DIN127B, M8, AT, ${x}, ${y}, -3.6, FLY, -50);`, `PART.NUT(ISO4032, M8, AT, ${x}, ${y}, -10.4, FLY, -50, SPIN, 540);`],
    how: ['ბოლტი ISO 4017 M8 სიგრძე 35', 'შაიბა M8', 'გროვერის შაიბა M8', 'ქანჩი M8 და მოუჭირე'], gap: 700, hold: 1500 }));
  st.push({ say: 'ვამოწმებ: ღერძის გასწვრივ ვზომავ პაკეტს და ვითვლი სიგრძეს.', cmd: 'PART.FIT(ISO4017_M8x35);', how: ['შეამოწმე ბოლტის სიგრძე'] });
  st.push({ say: 'მზადაა: ოთხივე ბოლტი მოჭერილია. ხრახნის სპირალი ჯერ არ იხატება და მოჭერის ცალკე ბრძანებაც ჯერ არ არსებობს, ეს მხოლოდ ანიმაციაა.', cmd: null });
  return st;
};
const DEMOS = {
  bolt: { title: 'bolted joint, one bolt: plate, copy, hole, bolt, washers, nut', steps: demoHoles([[0, 0]]) },
  bolt4: { title: 'bolted joint, four bolts: the bolts fly in one by one', steps: demoHoles([[-20, -20], [20, -20], [20, 20], [-20, 20]]) }
};
const DEMO = { cur: null };
const demoSleep = ms => new Promise(r => setTimeout(r, ms));
function demoAnim(D, on) {      // the editor's own tween of changes is off while a demo runs (it would move the plates and reset FLY)
  const A = window.SNARK.tween; if (!A) return;
  if (on) { if (D.animKeep === undefined) { D.animKeep = A.get(); A.set(0); } } else if (D.animKeep !== undefined) { A.set(D.animKeep); D.animKeep = undefined; }
}
function demoBar() {
  let b = document.getElementById('demoBar'); if (b) return b;
  b = document.createElement('div'); b.id = 'demoBar';
  b.style.cssText = 'position:fixed;left:42%;top:50px;transform:translateX(-50%);z-index:50;display:none;gap:6px;align-items:center;padding:6px 10px;background:#1c2330;color:#e8edf5;border:1px solid #4a90d9;border-radius:8px;font:13px system-ui,sans-serif;width:min(92vw,560px);box-sizing:border-box';      // a fixed size: the buttons never move
  b.innerHTML = [['⏸', 'DEMO.PAUSE;', 'pause'], ['▶', 'DEMO.PLAY;', 'play'], ['⏭', 'DEMO.NEXT;', 'one step'], ['⏹', 'DEMO.STOP;', 'stop']]
    .map(([t, c, h]) => '<button title="' + h + ' — ' + c + '" data-c="' + c + '" style="flex:none;cursor:pointer;background:#2a3446;color:inherit;border:1px solid #4a90d9;border-radius:5px;padding:2px 8px">' + t + '</button>').join('') + '<span id="demoTxt" style="flex:1 1 0;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin-left:4px"></span>';      // the buttons first: they never move, whatever the text
  b.querySelectorAll('button').forEach(x => x.onclick = () => window.SNARK.exec(x.dataset.c));
  document.body.appendChild(b); return b;
}
function demoShow(D, extra) { const b = demoBar(); b.style.display = D ? 'flex' : 'none'; if (D) { const t = b.querySelector('#demoTxt'); t.textContent = (D.paused ? '⏸ ' : '🎬 ') + (D.i + (D.paused ? 1 : 0)) + '/' + D.steps.length + (extra ? ' · ' + extra : ''); t.title = t.textContent; } }
const demoHow = st => { let h = st.how; if (!h && st.cmd && !Array.isArray(st.cmd)) { try { h = templates(st.cmd); } catch (e) { h = null; } } return h && h.length ? h : null; };
function demoCmd(D, st) {      // {DRILL} {LOWER} {UPPER}: names of the objects as they were really given
  return st.cmd && [].concat(st.cmd).join(' ').replace(/\{(\w+)\}/g, (_, k) => D.vars[k] || k);
}
async function demoStep(D) {
  if (D.busy) return; D.busy = true;
  try {
    const st = D.steps[D.i];
    if (st.say) window.SNARK.note('🎬 ' + (D.i + 1) + '/' + D.steps.length + ' · ' + st.say, 'info'); demoShow(D, st.say || '');
    const talk = D.voice && st.say ? Promise.resolve().then(() => speak(st.say, true)).catch(() => {}) : null;      // it talks WHILE the work goes on
    for (const c0 of [].concat(st.cmd || [])) {
      const cmd = demoCmd(D, { cmd: c0 }), keys = () => window.SNARK.objects.list().map(o => o.key), before = keys();
      await window.SNARK.exec(cmd);
      const now = keys(), added = now.filter(k => !before.includes(k));
      if (/OBJECT\.ADD\.CYLINDER/.test(cmd) && added[0]) D.vars.DRILL = added[0];
      if (/OBJECT\.ADD\.CUBE/.test(cmd) && added[0]) D.vars.FIRST = added[0];
      if (/OBJECT\.COPY/.test(cmd) && added[0]) { D.vars.LOWER = D.vars.FIRST; D.vars.UPPER = added[0]; }
      if (/ FLY,/.test(cmd)) await demoSleep(st.gap || 300);
    }
    if (st.hold) await demoSleep(st.hold);
    if (talk) await talk;
    D.i++;
  } finally { D.busy = false; }
}
async function demoLoop(D) {
  while (DEMO.cur === D && D.i < D.steps.length) {
    if (D.paused) { await demoSleep(150); continue; }
    await demoStep(D); if (DEMO.cur !== D) return; if (!D.paused) await demoSleep(900);
  }
  if (DEMO.cur === D) { demoAnim(D, false); window.SNARK.note('🎬 end of the demo "' + D.id + '" — everything above you can type yourself', 'ok'); DEMO.cur = null; demoShow(null); }
}
function demoPausedCard(D) {
  const st = D.steps[D.i]; if (!st) return 'paused at the end';
  const how = demoHow(st), cmd = demoCmd(D, st);
  return '⏸ paused before step ' + (D.i + 1) + '/' + D.steps.length + '\n   next: ' + (st.say || '(same as the step before)') + '\n   command: ' + (cmd || '(only explanation)') + '\n   by voice you would say: ' + (how ? how.map(x => '“' + x + '”').join(' · ') : '(no ready phrase)') + '\n   DEMO.NEXT = one step · DEMO.PLAY = go on · DEMO.STOP';
}
const demoNeed = () => { if (!DEMO.cur) throw Error('no demo is running — DEMO.LIST, DEMO.RUN(bolt)'); return DEMO.cur; };
window.SNARK.commands = Object.assign(window.SNARK.commands || {}, {
  'DEMO': () => ({ changed: false, info: 'DEMO.LIST · DEMO.RUN(bolt) · DEMO.RUN(bolt4) · DEMO.PAUSE · DEMO.PLAY · DEMO.NEXT · DEMO.STOP · DEMO.STEPS(bolt)' }),
  'DEMO LIST': () => ({ changed: false, info: Object.entries(DEMOS).map(([k, d]) => k + ' — ' + d.title + ' (' + d.steps.length + ' steps)').join('\n') }),
  'DEMO STEPS': a => { const d = DEMOS[String(a || 'bolt').trim().toLowerCase()]; if (!d) throw Error('no such demo — DEMO.LIST'); return { changed: false, info: d.steps.map((s, i) => (i + 1) + '. ' + s.say + (s.cmd ? '\n     ' + [].concat(s.cmd).join('\n     ') : '')).join('\n') }; },
  'DEMO RUN': a => {
    const id = String(a || 'bolt').replace(/[\s,()]/g, '').toLowerCase() || 'bolt', d = DEMOS[id]; if (!d) throw Error('no such demo "' + id + '" — DEMO.LIST');
    if (DEMO.cur) { DEMO.cur.stopped = true; demoAnim(DEMO.cur, false); }
    const D = DEMO.cur = { id, steps: d.steps, i: 0, paused: false, busy: false, vars: {}, voice: !!(typeof voiceSpeak === 'function' && voiceSpeak() && voiceKey()) };
    demoAnim(D, true); setTimeout(() => demoLoop(D), 0);
    return { changed: false, info: '🎬 demo "' + id + '": ' + d.title + (D.voice ? '' : ' · (no voice: set VOICE.KEY and VOICE.SPEAK for the spoken version, the text is in the log)') + ' · DEMO.PAUSE stops at the next step' };
  },
  'DEMO PAUSE': () => { const D = demoNeed(); D.paused = true; demoShow(D); return { changed: false, info: demoPausedCard(D) }; },
  'DEMO PLAY': () => { const D = demoNeed(); D.paused = false; demoShow(D); return { changed: false, info: '▶ going on from step ' + (D.i + 1) }; },
  'DEMO NEXT': () => { const D = demoNeed(); D.paused = true; setTimeout(async () => { await demoStep(D); if (D.i >= D.steps.length) { demoAnim(D, false); DEMO.cur = null; demoShow(null); window.SNARK.note('🎬 end of the demo', 'ok'); } else { demoShow(D); window.SNARK.note(demoPausedCard(D), 'info'); } }, 0); return { changed: false, info: 'one step' }; },
  'DEMO STOP': () => { const D = DEMO.cur; if (D) demoAnim(D, false); DEMO.cur = null; demoShow(null); return { changed: false, info: D ? '⏹ stopped at step ' + (D.i + 1) + ' (UNDO takes back what it did)' : 'no demo is running' }; }
});
