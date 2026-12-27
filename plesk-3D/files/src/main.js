import { mount, unmount } from "svelte";
import App from "./App.svelte";
/* the browser must not put a saved e-mail or password into the search box of the window */
function noAutofill(el) {
	const fix = () => el.querySelectorAll("input:not([data-nofill])").forEach(i => {
		i.setAttribute("data-nofill", "1");
		i.setAttribute("autocomplete", "off");
		i.setAttribute("name", "fm-" + Math.random().toString(36).slice(2));
		if (i.type === "text") i.type = "search";
		i.setAttribute("data-lpignore", "true"); i.setAttribute("data-1p-ignore", "true");
		/* Chrome fills saved e-mails even with autocomplete=off; a read-only field it leaves alone. Writable once the person clicks it */
		if (i.type !== "file" && !i.value) {
			i.readOnly = true;
			const on = () => { i.readOnly = false; };
			i.addEventListener("focus", on); i.addEventListener("pointerdown", on);
			i.addEventListener("blur", () => { if (!i.value) i.readOnly = true; });
			/* and if something was put there before anyone typed, take it away */
			let typed = false; i.addEventListener("keydown", () => { typed = true; });
			const clean = () => { if (!typed && i.value.includes("@")) {   /* only a filled-in e-mail: a name being renamed stays */ i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } };
			[300, 1000, 2500].forEach(t => setTimeout(clean, t));
		}
	});
	fix();
	const mo = new MutationObserver(fix); mo.observe(el, { childList: true, subtree: true });
	return mo;
}
/* SnarkFiles.mountFiles(el, { call(action, body) → Promise, onopen({id,name,format}), onerror(e), lang }) → { reload(), destroy() } */
export function mountFiles(el, opts) {
	const app = mount(App, { target: el, props: opts });   /* the manager (the workspace's My files) */
	const mo = noAutofill(el);
	return { reload: () => app.reload(), openTrash: () => app.openTrash(), destroy: () => { mo.disconnect(); unmount(app); } };
}

/* the window inside an editor: Open or Save, over the editor; the editor stays as it is underneath.
   SnarkFiles.dialog({ mode: "open"|"save", call, accept: [formats], name, lang, dark }) →
   Promise of null (cancelled) or { id, name, format, folder } for open, { folder, name, existing: id|null } for save */
const T = {
	ka: { open: "გახსნა", save: "შენახვა", cancel: "გაუქმება", topen: "ღრუბლიდან გახსნა", tsave: "ღრუბელში შენახვა", name: "სახელი:", chooseFile: "აირჩიე ფაილი", noName: "დაწერე სახელი",
		cant: "ეს რედაქტორი ამ ფაილს ვერ გახსნის", replace: n => "„" + n + "“ ამ საქაღალდეში უკვე არის. შევცვალო?" },
	en: { open: "Open", save: "Save", cancel: "Cancel", topen: "Open from Cloud", tsave: "Save to Cloud", name: "Name:", chooseFile: "Choose a file", noName: "Write a name",
		cant: "This editor cannot open this file", replace: n => "\"" + n + "\" is already in this folder. Replace it?" },
};
const LASTK = "snark.files.path";
export function dialog(o) {
	const t = T[o.lang] || T.ka, save = o.mode === "save";
	let start = "/"; try { start = localStorage.getItem(LASTK) || "/"; } catch (e) {}
	return new Promise(done => {
		const css = "position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:15px Arial,sans-serif";
		const ov = document.createElement("div"); ov.style.cssText = css; ov.className = "snk-dlg";
		const box = document.createElement("div");
		box.style.cssText = "width:min(1100px,94vw);height:min(720px,88vh);display:flex;flex-direction:column;background:" + (o.dark ? "#2b2b2b" : "#fff") + ";color:" + (o.dark ? "#e8e8e8" : "#111") + ";border:2px solid #555;box-shadow:0 10px 40px rgba(0,0,0,.5)";
		const head = document.createElement("div"); head.textContent = save ? t.tsave : t.topen;
		head.style.cssText = "padding:9px 14px;font-weight:bold;background:" + (o.dark ? "#3a3a3a" : "#e2e2e2");
		const mid = document.createElement("div"); mid.style.cssText = "flex:1;min-height:0;position:relative";
		const foot = document.createElement("div"); foot.style.cssText = "display:flex;align-items:center;gap:10px;padding:10px 14px;border-top:1px solid #666";
		const msg = document.createElement("span"); msg.style.cssText = "flex:1;color:#e8a33a;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
		const btn = (label, main) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label;
			b.style.cssText = "font:15px Arial,sans-serif;padding:6px 18px;cursor:pointer;border:1px solid #777;background:" + (main ? "#e8dcb5" : (o.dark ? "#444" : "#f2f2f2")) + ";color:" + (main ? "#111" : "inherit"); return b; };
		let input = null;
		if (save) {
			const l = document.createElement("span"); l.textContent = t.name;
			input = document.createElement("input"); input.value = o.name || ""; input.autocomplete = "off"; input.spellcheck = false;
			input.style.cssText = "width:340px;font:15px Arial,sans-serif;padding:5px 8px;border:1px solid #777;background:" + (o.dark ? "#1e1e1e" : "#fff") + ";color:inherit";
			foot.append(l, input);
		}
		const bCancel = btn(t.cancel), bOk = btn(save ? t.save : t.open, true);
		foot.append(msg, bCancel, bOk);
		box.append(head, mid, foot); ov.append(box); document.body.append(ov);
		/* keys and clicks stay in this window: the editors listen on the whole page */
		for (const ev of ["keydown", "keyup", "keypress", "wheel", "pointerdown", "pointerup", "pointermove"])   /* mouse clicks go on: the window closes its menus by them */
			ov.addEventListener(ev, e => e.stopPropagation());
		const say = s => { msg.textContent = s || ""; };
		let fm = null, finished = false;
		const finish = v => { if (finished) return; finished = true;
			try { if (fm) localStorage.setItem(LASTK, fm.where().path); } catch (e) {}
			mo.disconnect(); unmount(fm); ov.remove(); removeEventListener("keydown", esc, true); done(v); };
		const esc = e => { if (e.key === "Escape" && !document.querySelector(".wx-modal, .wx-menu")) { e.stopPropagation(); finish(null); } };
		addEventListener("keydown", esc, true);
		const pickOpen = f => { if (!o.accept || o.accept.includes(f.format)) finish(f); else say(t.cant); };
		fm = mount(App, { target: mid, props: {
			call: o.call, lang: o.lang || "ka", dark: !!o.dark, pick: o.mode, accept: o.accept || null, startPath: start, thumbBase: o.thumbBase || null,
			onerror: e => say(String(e && e.message || e)),
			onopen: f => { if (save) { if (input) input.value = f.name; } else pickOpen(f); },
			onselect: s => { say(""); if (save && s.file && s.ok && input) input.value = s.file.title || s.file.name; },
		} });
		const mo = noAutofill(mid);
		bCancel.onclick = () => finish(null);
		bOk.onclick = () => {
			const s = fm.where();
			if (!save) { if (!s.file) return say(t.chooseFile); return pickOpen({ id: s.file.dbid, name: s.file.title || s.file.name, format: s.file.fmt, folder: s.file.folder }); }
			const name = (input.value || "").trim(); if (!name) { say(t.noName); input.focus(); return; }
			const same = s.files.find(f => (f.title || f.name) === name && (!o.accept || o.accept.includes(f.fmt)));
			if (same && !confirm(t.replace(name))) return;
			finish({ folder: s.path, name, existing: same ? same.dbid : null });
		};
		if (input) { input.addEventListener("keydown", e => { if (e.key === "Enter") bOk.click(); }); setTimeout(() => { input.focus(); input.select(); }, 50); }
	});
}

/* ---------- the Snark container (ZIP): manifest.json + the parts + thumb.webp ----------
   pack({ manifest, parts: { "2d.json": text }, thumb: Blob|null }) → Promise of base64 (for the site)
   unpack(base64) → { manifest, parts: { name: text } }   */
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export async function pack({ manifest, parts, thumb }) {
	const files = { "manifest.json": [strToU8(JSON.stringify(manifest, null, 1)), { level: 6 }] };
	for (const [name, text] of Object.entries(parts)) files[name] = [strToU8(text), { level: 9 }];
	if (thumb) files["thumb.webp"] = [new Uint8Array(await thumb.arrayBuffer()), { level: 0 }];   /* a picture is already packed */
	return b64(zipSync(files));
}
export function unpack(base64) {
	const all = unzipSync(unb64(base64)), parts = {};
	let manifest = null;
	for (const [name, u8] of Object.entries(all)) {
		if (name === "manifest.json") { try { manifest = JSON.parse(strFromU8(u8)); } catch (e) {} }
		else if (/\.json$/i.test(name)) parts[name] = strFromU8(u8);
	}
	return { manifest, parts };
}
export function bytes(base64) { return unb64(base64); }
