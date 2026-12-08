#!/usr/bin/env python3
"""Snark_editor_73 = Snark_editor_64 + PART (standard fasteners) + DEMO (self-playing how-to). Run from Snark-Editor/src:  python3 build73.py
Reads  ../Snark_editor_64.html, snark_fasteners.js, part_block.js, ../../standards/fasteners/fasteners_std_v2.json
Writes ../Snark_editor_73.html. Every edit is an exact string replacement that must match once."""
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, '..', 'Snark_editor_64.html'), encoding='utf8').read()
mod = open(os.path.join(here, 'snark_fasteners.js'), encoding='utf8').read()
blk = open(os.path.join(here, 'part_block.js'), encoding='utf8').read()
demo = open(os.path.join(here, 'demo_block.js'), encoding='utf8').read()
data = open(os.path.join(here, '..', '..', 'standards', 'fasteners', 'fasteners_std_v2.json'), encoding='utf8').read()
mod = mod.split("if (typeof module !== 'undefined')")[0]
def sub(s, old, new, count=1):
    if s.count(old) != count: sys.exit(f'expected {count} match(es), found {s.count(old)}: {old[:70]!r}')
    return s.replace(old, new)
s = src
s = sub(s, '<title>Snark_editor_64</title>', '<title>Snark_editor_73</title>')
s = sub(s, '<span class="brand">Snark_editor_64</span>', '<span class="brand">Snark_editor_73</span>')
s = sub(s, "'SNARK terminal v64 | mode: '", "'SNARK terminal v73 | mode: '")
s = sub(s, '/* SNARK terminal v64 (from v02).', '/* SNARK terminal v73 (from v02).')
# addToScene: no camera jump, and an optional metadata line for the part that is added
s = sub(s, 'function addToScene(text) {\n  if (!S.objects.length && !(S.foreign.bodies || []).length) { loadText(text); return; }',
 'function addToScene(text, reframe = true, metaFn = null) {      // v65: reframe=false keeps the camera; metaFn(nameMap) → a #@fastener line written with the part\n'
 '  if (!S.objects.length && !(S.foreign.bodies || []).length) { if (metaFn) { const d0 = parseSnark(text); d0.unknown.push({ raw: metaFn(new Map([...d0.patches.keys()].map(k => [k, k]))), note: \'\' }); text = writeSnark(d0); } loadText(text, reframe); return; }')
s = sub(s, '  loadText(writeSnark(A));\n}\n\n/* ═══════════════════ colour by how a body is built', '  if (metaFn) A.unknown.push({ raw: metaFn(nmap), note: \'\' });\n  loadText(writeSnark(A), reframe);\n}\n\n/* ═══════════════════ colour by how a body is built')
# the PART block, before the OBJECT commands are registered
anchor = "Object.assign(window.SNARK.commands, { 'OBJECT DELETE': objDelete,"
s = sub(s, anchor, "/* ── v65: standard fasteners: the data of the standards, then the generator, then the commands ── */\nconst FAST_DATA = " + data.strip() + ";\n" + mod + "\n" + blk + "\n" + anchor)
# terminal: names, arguments, the switch
s = sub(s, "const COMMANDS = ['SECTION AXIS',", "const COMMANDS = ['DEMO RUN','DEMO PAUSE','DEMO PLAY','DEMO NEXT','DEMO STOP','DEMO LIST','DEMO STEPS','DEMO','PART BOLT','PART NUT','PART WASHER','PART ROD','PART REPLACE','PART FIT','PART LIST','PART','SECTION AXIS',")
s = sub(s, '  const SAY_CACHE=new Map();', '/* v65: DEMO (needs templates/speak of this scope) */\n' + demo + '\n  const SAY_CACHE=new Map();')
s = sub(s, "const WITH_ARGS=n=>n==='VOICE MODE'||", "const WITH_ARGS=n=>/^PART (BOLT|NUT|WASHER|ROD|REPLACE|FIT)$/.test(n)||/^DEMO (RUN|STEPS)$/.test(n)||n==='VOICE MODE'||")
s = sub(s, "          case 'OBJECT ADD':{ const r=window.SNARK.commands['OBJECT ADD'](args);",
 "          case 'PART BOLT': case 'PART NUT': case 'PART WASHER': case 'PART ROD': case 'PART REPLACE': case 'PART FIT':{ const r=window.SNARK.commands[word](args); say(r.changed?'OK · '+r.info:r.info,r.changed?'ok':'info'); break; }\n"
 "          case 'DEMO RUN': case 'DEMO STEPS': case 'DEMO PAUSE': case 'DEMO PLAY': case 'DEMO NEXT': case 'DEMO STOP': case 'DEMO LIST': case 'DEMO':{ const r=window.SNARK.commands[word](args); say(r.info,'info'); break; }\n"
 "          case 'PART LIST':{ say(window.SNARK.commands['PART LIST']().info,'info'); break; }\n"
 "          case 'PART': say('which? PART.BOLT(ISO4017, M8, 40) · PART.NUT(M8) · PART.WASHER(M8) · PART.WASHER(DIN127B, M8) · PART.ROD(M8, 1000) · PART.REPLACE(name, 45) · PART.FIT(name) · PART.LIST','err'); break;\n"
 "          case 'OBJECT ADD':{ const r=window.SNARK.commands['OBJECT ADD'](args);")

# v69: Enter runs a line that ends with ";" (either Enter key); a line without ";" just gets a new line (nothing is added to it)
old_enter = """      let line=v.slice(ls,le);
      if(c===le && line.trim() && !/^\\s*(#|\\/\\/)/.test(line) && !/;\\s*$/.test(line)){
        line=line.replace(/\\s+$/,''); if(line.includes('(') && !line.includes(')')) line+=')'; line+=';';
      }
      const left=c===le?v.slice(0,ls)+line:v.slice(0,c), right=c===le?v.slice(le):v.slice(c);
      input.value=left+'\\n'+right; input.selectionStart=input.selectionEnd=left.length+1;"""
new_enter = """      const line=v.slice(ls,le);
      if(c===le && /;\\s*$/.test(line) && !/^\\s*(#|\\/\\/)/.test(line)){      // v69: the line ends with ";" → run (the other lines of the text get their ")" and ";" first)
        input.value=v.split('\\n').map(l=>{ if(!l.trim() || /^\\s*(#|\\/\\/)/.test(l) || /;\\s*$/.test(l)) return l; l=l.replace(/\\s+$/,''); if(l.includes('(') && !l.includes(')')) l+=')'; return l+';'; }).join('\\n');
        armed=false; void run(); return;
      }
      const left=v.slice(0,c), right=v.slice(c);      // no ";" → an ordinary new line, nothing is added
      input.value=left+'\\n'+right; input.selectionStart=input.selectionEnd=left.length+1;"""
s = sub(s, old_enter, new_enter)
# v69: the v30 shortcut (Enter runs OBJECT.ADD.CUBE… without ";") goes: ";" is what decides
i0 = s.index("    if(event.key==='Enter' && !event.shiftKey && !input.value.includes('\\n') && /^OBJECT ADD (CUBE|CYLINDER|SPHERE)")
i1 = s.index("\n", i0)
s = s[:i0] + s[i1 + 1:]

open(os.path.join(here, '..', 'Snark_editor_73.html'), 'w', encoding='utf8').write(s)
print('Snark_editor_73.html', len(s), 'bytes')
