/* ═══════════ v66: DEMO — "show me how": the editor does it, says what it does, and can be paused ═══════════
   A demo is a list of steps {say, cmd, how}. say = what is spoken/written, cmd = the command that is run (the very
   same line you could type), how = how you would say it by voice (if absent, templates(cmd) is asked).
   DEMO.RUN(bolt) · DEMO.PAUSE · DEMO.NEXT (one step) · DEMO.PLAY · DEMO.STOP · DEMO.LIST · DEMO.STEPS(bolt) */
const DEMOS = {
  bolt: { title: 'bolted joint of two plates: plate, copy, hole, bolt, washers, nut', steps: [
    { say: 'ვიწყებთ სუფთა სცენით. თუ რამე გქონდა, UNDO დაგიბრუნებს.', cmd: 'CLEAR.SCENE;', how: ['სცენა გაასუფთავე'] },
    { say: 'ავიღოთ კუბი.', cmd: 'OBJECT.ADD.CUBE(60, 60, 60);', how: ['კუბი შემოიტანე', 'კუბი 60'] },
    { say: 'დავაბრტყელოთ: ათი მილიმეტრის ფირფიტა.', cmd: 'OBJECT.SIZE.LAST(60, 60, 10);', how: ['ბოლო ობიექტი გააბრტყელე ათ მილიმეტრამდე'] },
    { say: 'იატაკზე დავდოთ.', cmd: 'OBJECT.PLACE.LAST(0, 0, 5);', how: ['დასვი ნულ ნულ ხუთზე'] },
    { say: 'ფირფიტას ვამრავლებთ და ასლს ზემოდან დავადებთ.', cmd: 'OBJECT.COPY.LAST(0, 0, 10);', how: ['დააკოპირე და ათით ზემოთ აწიე'] },
    { say: 'ბურღი: ცილინდრი დიამეტრი ცხრა, ორივე ფირფიტას გაივლის.', cmd: 'OBJECT.ADD.CYLINDER(9, 40);', how: ['ცილინდრი შემოიტანე ცხრა ორმოცი'] },
    { say: 'ბურღი ფირფიტების ღერძზე დავდოთ.', cmd: 'OBJECT.PLACE.LAST(0, 0, 10);', how: ['დასვი ცენტრში ათის სიმაღლეზე'] },
    { say: 'გავახვრიტოთ ქვედა ფირფიტა.', cmd: 'OBJECT.CUT.{DRILL}({LOWER});', how: ['ბურღით გახვრიტე ქვედა ფირფიტა'] },
    { say: 'და ზედა ფირფიტა.', cmd: 'OBJECT.CUT.{DRILL}({UPPER});', how: ['ბურღით გახვრიტე ზედა ფირფიტა'] },
    { say: 'ბოლტს მაღაზიიდან ავიღებდით. მაღაზია ჯერ არ არის — რიცხვებს სტანდარტების ცხრილიდან ვიღებთ: ISO 4017, M8, სიგრძე 35.', cmd: 'PART.BOLT(ISO4017, M8, 35, AT, 0, 0, -15);', how: ['ბოლტი ISO 4017 M8 სიგრძე 35'] },
    { say: 'ბრტყელი შაიბა ფირფიტის ქვეშ.', cmd: 'PART.WASHER(ISO7089, M8, AT, 0, 0, -1.6);', how: ['შაიბა M8'] },
    { say: 'გროვერის შაიბა მის ქვეშ.', cmd: 'PART.WASHER(DIN127B, M8, AT, 0, 0, -3.6);', how: ['გროვერის შაიბა M8'] },
    { say: 'ქანჩი ბოლოში.', cmd: 'PART.NUT(ISO4032, M8, AT, 0, 0, -10.4);', how: ['ქანჩი M8'] },
    { say: 'ვამოწმებ: ღერძის გასწვრივ ვზომავ პაკეტს და ვითვლი სიგრძეს.', cmd: 'PART.FIT(ISO4017_M8x35);', how: ['შეამოწმე ბოლტის სიგრძე'] },
    { say: 'მოჭერა: ქანჩი ახლა ზუსტად შაიბაზე ზის, ხრახნის სპირალი კი ჯერ არ იხატება. ეს არის მთელი ხრახნიანი შეერთება.', cmd: null }
  ] }
};
const DEMO = { cur: null };
const demoSleep = ms => new Promise(r => setTimeout(r, ms));
function demoBar() {
  let b = document.getElementById('demoBar'); if (b) return b;
  b = document.createElement('div'); b.id = 'demoBar';
  b.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:50;display:none;gap:6px;align-items:center;padding:6px 10px;background:#1c2330;color:#e8edf5;border:1px solid #4a90d9;border-radius:8px;font:13px system-ui,sans-serif;max-width:92vw';
  b.innerHTML = '<span id="demoTxt" style="max-width:52vw"></span>' + [['⏸', 'DEMO.PAUSE;', 'pause'], ['▶', 'DEMO.PLAY;', 'play'], ['⏭', 'DEMO.NEXT;', 'one step'], ['⏹', 'DEMO.STOP;', 'stop']]
    .map(([t, c, h]) => '<button title="' + h + ' — ' + c + '" data-c="' + c + '" style="cursor:pointer;background:#2a3446;color:inherit;border:1px solid #4a90d9;border-radius:5px;padding:2px 8px">' + t + '</button>').join('');
  b.querySelectorAll('button').forEach(x => x.onclick = () => window.SNARK.exec(x.dataset.c));
  document.body.appendChild(b); return b;
}
function demoShow(D, extra) { const b = demoBar(); b.style.display = D ? 'flex' : 'none'; if (D) b.querySelector('#demoTxt').textContent = (D.paused ? '⏸ ' : '🎬 ') + (D.i + (D.paused ? 1 : 0)) + '/' + D.steps.length + (extra ? ' · ' + extra : ''); }
const demoHow = st => { let h = st.how; if (!h && st.cmd) { try { h = templates(st.cmd); } catch (e) { h = null; } } return h && h.length ? h : null; };
function demoCmd(D, st) {      // {DRILL} {LOWER} {UPPER}: names of the objects as they were really given
  return st.cmd && st.cmd.replace(/\{(\w+)\}/g, (_, k) => D.vars[k] || k);
}
async function demoStep(D) {
  if (D.busy) return; D.busy = true;
  try {
    const st = D.steps[D.i];
    window.SNARK.note('🎬 ' + (D.i + 1) + '/' + D.steps.length + ' · ' + st.say, 'info'); demoShow(D, st.say);
    if (D.voice) { try { await speak(st.say, true); } catch (e) {} }
    const cmd = demoCmd(D, st);
    if (cmd) {
      const keys = () => window.SNARK.objects.list().map(o => o.key), before = keys();
      await window.SNARK.exec(cmd);
      const now = keys(), added = now.filter(k => !before.includes(k));
      if (/OBJECT\.ADD\.CYLINDER/.test(cmd) && added[0]) D.vars.DRILL = added[0];
      if (/OBJECT\.ADD\.CUBE/.test(cmd) && added[0]) D.vars.FIRST = added[0];
      if (/OBJECT\.COPY/.test(cmd) && added[0]) { D.vars.LOWER = D.vars.FIRST; D.vars.UPPER = added[0]; }
    }
    D.i++;
  } finally { D.busy = false; }
}
async function demoLoop(D) {
  while (DEMO.cur === D && D.i < D.steps.length) {
    if (D.paused) { await demoSleep(150); continue; }
    await demoStep(D); if (DEMO.cur !== D) return; if (!D.paused) await demoSleep(900);
  }
  if (DEMO.cur === D) { window.SNARK.note('🎬 end of the demo "' + D.id + '" — everything above you can type yourself', 'ok'); DEMO.cur = null; demoShow(null); }
}
function demoPausedCard(D) {
  const st = D.steps[D.i]; if (!st) return 'paused at the end';
  const how = demoHow(st), cmd = demoCmd(D, st);
  return '⏸ paused before step ' + (D.i + 1) + '/' + D.steps.length + '\n   next: ' + st.say + '\n   command: ' + (cmd || '(only explanation)') + '\n   by voice you would say: ' + (how ? how.map(x => '“' + x + '”').join(' · ') : '(no ready phrase)') + '\n   DEMO.NEXT = one step · DEMO.PLAY = go on · DEMO.STOP';
}
const demoNeed = () => { if (!DEMO.cur) throw Error('no demo is running — DEMO.LIST, DEMO.RUN(bolt)'); return DEMO.cur; };
window.SNARK.commands = Object.assign(window.SNARK.commands || {}, {
  'DEMO': () => ({ changed: false, info: 'DEMO.LIST · DEMO.RUN(bolt) · DEMO.PAUSE · DEMO.PLAY · DEMO.NEXT · DEMO.STOP · DEMO.STEPS(bolt)' }),
  'DEMO LIST': () => ({ changed: false, info: Object.entries(DEMOS).map(([k, d]) => k + ' — ' + d.title + ' (' + d.steps.length + ' steps)').join('\n') }),
  'DEMO STEPS': a => { const d = DEMOS[String(a || 'bolt').trim().toLowerCase()]; if (!d) throw Error('no such demo — DEMO.LIST'); return { changed: false, info: d.steps.map((s, i) => (i + 1) + '. ' + s.say + (s.cmd ? '\n     ' + s.cmd : '')).join('\n') }; },
  'DEMO RUN': a => {
    const id = String(a || 'bolt').replace(/[\s,()]/g, '').toLowerCase() || 'bolt', d = DEMOS[id]; if (!d) throw Error('no such demo "' + id + '" — DEMO.LIST');
    if (DEMO.cur) DEMO.cur.stopped = true;
    const D = DEMO.cur = { id, steps: d.steps, i: 0, paused: false, busy: false, vars: {}, voice: !!(typeof voiceSpeak === 'function' && voiceSpeak() && voiceKey()) };
    setTimeout(() => demoLoop(D), 0);
    return { changed: false, info: '🎬 demo "' + id + '": ' + d.title + (D.voice ? '' : ' · (no voice: set VOICE.KEY and VOICE.SPEAK for the spoken version, the text is in the log)') + ' · DEMO.PAUSE stops at the next step' };
  },
  'DEMO PAUSE': () => { const D = demoNeed(); D.paused = true; demoShow(D); return { changed: false, info: demoPausedCard(D) }; },
  'DEMO PLAY': () => { const D = demoNeed(); D.paused = false; demoShow(D); return { changed: false, info: '▶ going on from step ' + (D.i + 1) }; },
  'DEMO NEXT': () => { const D = demoNeed(); D.paused = true; setTimeout(async () => { await demoStep(D); if (D.i >= D.steps.length) { DEMO.cur = null; demoShow(null); window.SNARK.note('🎬 end of the demo', 'ok'); } else { demoShow(D); window.SNARK.note(demoPausedCard(D), 'info'); } }, 0); return { changed: false, info: 'one step' }; },
  'DEMO STOP': () => { const D = DEMO.cur; DEMO.cur = null; demoShow(null); return { changed: false, info: D ? '⏹ stopped at step ' + (D.i + 1) + ' (UNDO takes back what it did)' : 'no demo is running' }; }
});
