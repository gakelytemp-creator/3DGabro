<script>
	/* the file window of googuly (SVAR File Manager, MIT): our drawings as files, folders only in our database.
	   Every change is made on the screen at once and sent to the site; if the site refuses, the list is read again. */
	import { Filemanager, Willow, WillowDark, getMenuOptions } from "@svar-ui/svelte-filemanager";
	import { Locale } from "@svar-ui/svelte-core";
	import ka from "./ka.js";
	import "./icons.css";   /* the small signs of the window, without the SVAR icon font from its CDN */

	/* pick: none (manage), "open" or "save" (the window inside an editor); accept: the formats that editor can take — the others are grey */
	let { call, onopen, onerror, onselect, lang = "ka", dark = false, pick = null, accept = null, startPath = "/", thumbBase = null } = $props();
	const ok = f => !accept || accept.includes(f.fmt);
	let data = $state([]);
	let fmApi = null;

	/* the trash: a folder of the window only (its name ends with a no-break space, which the site refuses in folder names) */
	const TRASH = "/" + (lang === "ka" ? "ნაგავი" : "Trash") + "\u00a0";
	const inTrash = id => typeof id === "string" && (id === TRASH || id.startsWith(TRASH + "/"));
	const L = lang === "ka"
		? { restore: "აღდგენა", purge: "საბოლოოდ წაშლა", empty: "ნაგვის გასუფთავება", emptyq: "ნაგავში რაც არის, საბოლოოდ წავშალო?", left: n => n <= 0 ? "დღეს წაიშლება" : "დარჩა " + n + " დღე", first: "ჯერ აღადგინე", no: "ნაგავში ეს არ შეიძლება" }
		: { restore: "Restore", purge: "Delete forever", empty: "Empty the trash", emptyq: "Delete everything in the trash for good?", left: n => n <= 0 ? "goes today" : n + " days left", first: "Restore it first", no: "Not in the trash" };
	const kinds = { snark2d: "2D", "snark3d-state": "3D" };
	const kindOf = f => kinds[f] || "SNARK";

	function build(r) {
		const out = [];
		for (const p of r.folders) out.push({ id: p, type: "folder" });
		const used = new Set(r.folders);
		for (const f of r.files) {
			const base = (f.folder === "/" ? "" : f.folder) + "/";
			let name = f.title.replace(/\//g, "∕"), id = base + name, k = 2;
			while (used.has(id)) id = base + name + " (" + k++ + ")";   /* two drawings with one name: the second gets (2) */
			used.add(id);
			out.push({ id, type: "file", size: f.size, date: new Date(f.updated.replace(" ", "T")), dbid: f.id, fmt: f.format, title: f.title, folder: f.folder, thumbUrl: f.thumb && thumbBase ? thumbBase + "?a=thumb&id=" + f.id + "&v=" + encodeURIComponent(f.updated) : null });
		}
		if (!pick) {   /* the trash is seen only in the workspace, not in the editors' Open / Save */
			out.push({ id: TRASH, type: "folder" });
			for (const f of r.trash || []) {
				const days = Math.ceil((f.purge - r.now) / 86400);
				let id = TRASH + "/" + f.title.replace(/\//g, "∕") + " · " + L.left(days), k = 2;
				while (used.has(id)) id = TRASH + "/" + f.title.replace(/\//g, "∕") + " (" + k++ + ") · " + L.left(days);
				used.add(id);
				out.push({ id, type: "file", size: f.size, date: new Date(f.deleted * 1000), dbid: f.id, fmt: f.format, title: f.title, folder: f.folder, trashed: true });
			}
		}
		return out;
	}
	export async function reload() {
		try {
			const keep = fmApi ? fmApi.getState().panels[fmApi.getState().activePanel || 0].path : startPath;
			data = build(await call("fs_list", {}));
			setTimeout(() => { if (fmApi && keep && keep !== "/" && fmApi.getFile(keep)) fmApi.exec("set-path", { id: keep }); grey(); }, 0);
		}
		catch (e) { onerror && onerror(e); }
	}
	reload();

	/* where the window stands and what is chosen (for the editor's Open / Save buttons) */
	export function where() {
		if (!fmApi) return { path: "/", file: null, files: [] };
		const st = fmApi.getState(), pn = st.panels[st.activePanel || 0];
		const f = pn.selected.length === 1 ? fmApi.getFile(pn.selected[0]) : null;
		const here = (fmApi.getFile(pn.path)?.data || []).filter(x => x.type !== "folder");
		return { path: pn.path, file: f && f.type !== "folder" ? f : null, files: here, ok: f ? ok(f) : false, sel: pn.selected.map(id => fmApi.getFile(id)).filter(Boolean) };
	}
	/* the files this editor cannot take: grey rows (the table marks each row with data-id) */
	let host;
	function grey() {
		if (!host) return;
		host.querySelectorAll("[data-id]").forEach(el => {
			const raw = el.getAttribute("data-id") || "", id = raw.startsWith(":") ? raw.slice(1) : raw, f = fmApi && fmApi.getFile(id);   /* SVAR writes text ids as ":id" */
			if (accept) el.classList.toggle("snk-na", !!(f && f.type !== "folder" && !ok(f)));
			el.classList.toggle("snk-hide", id === TRASH && !!el.closest(".wx-row, li.wx-folder, .wx-item") && !el.closest(".wx-breadcrumbs, .wx-crumbs"));   /* the trash is opened by its own button, not from the list */
		});
	}
	/* the trash button of the page (next to the title) */
	export function openTrash() { if (fmApi && fmApi.getFile(TRASH)) fmApi.exec("set-path", { id: TRASH }); }
	export function inTrashNow() { return fmApi ? inTrash(where().path) : false; }
	$effect(() => { if (!host) return; const mo = new MutationObserver(() => grey()); mo.observe(host, { childList: true, subtree: true }); return () => mo.disconnect(); });
	const pathOf = id => id;                                        /* folder ids are their paths */
	const join = (parent, name) => (parent === "/" ? "" : parent) + "/" + name;
	const fail = e => { onerror && onerror(e); reload(); };
	const send = (a, b) => call(a, b).catch(fail);

	function init(api) {
		fmApi = api;
		/* what was there before a change (after it, the old ids are gone) */
		api.intercept("delete-files", ev => {
			const files = [], folders = [], gone = [];
			for (const id of ev.ids) {
				const f = api.getFile(id); if (!f) continue;
				if (id === TRASH) { onerror && onerror(new Error(L.no)); return false; }
				if (f.trashed) gone.push(f.dbid);                       /* in the trash: forever */
				else f.type === "folder" ? folders.push(pathOf(id)) : files.push(f.dbid);   /* elsewhere: into the trash */
			}
			if (gone.length) call("fs_purge", { ids: gone }).then(reload).catch(fail);
			if (files.length || folders.length) call("fs_delete", { ids: files, folders }).then(reload).catch(fail);
		});
		/* nothing goes into the trash or out of it by moving, copying or renaming: Delete and Restore do that */
		const guard = (ids, target) => { if (inTrash(target) || ids.some(inTrash)) { onerror && onerror(new Error(L.no)); return true; } return false; };
		api.intercept("move-files", ev => guard(ev.ids, ev.target) ? false : undefined);
		api.intercept("copy-files", ev => guard(ev.ids, ev.target) ? false : undefined);
		api.intercept("rename-file", ev => inTrash(ev.id) ? (onerror && onerror(new Error(L.no)), false) : undefined);
		api.intercept("create-file", ev => inTrash(ev.parent) ? (onerror && onerror(new Error(L.no)), false) : undefined);
		api.intercept("rename-file", ev => {
			const f = api.getFile(ev.id); if (!f || f.name === ev.name) return;
			if (f.type === "folder") send("fs_folder_move", { path: f.id, to: join(f.parent, ev.name) });
			else send("fs_rename_file", { id: f.dbid, title: ev.name });
		});
		api.intercept("move-files", ev => {
			const files = [];
			for (const id of ev.ids) {
				const f = api.getFile(id); if (!f) continue;
				if (f.type === "folder") send("fs_folder_move", { path: f.id, to: join(ev.target, f.name) });
				else files.push(f.dbid);
			}
			if (files.length) send("fs_move", { ids: files, folder: ev.target });
		});
		api.intercept("copy-files", ev => {
			if (ev.ids.some(id => api.getFile(id)?.type === "folder")) { onerror && onerror(new Error("საქაღალდის კოპირება ჯერ არ შეიძლება — მხოლოდ ფაილების")); return false; }
			ev._dbids = ev.ids.map(id => api.getFile(id)?.dbid);
		});
		api.on("copy-files", ev => {
			if (!ev.newIds) return;
			call("fs_copy", { ids: ev._dbids, folder: ev.target }).then(r => {
				r.ids.forEach((dbid, i) => { const n = api.getFile(ev.newIds[i]); if (n) n.dbid = dbid; });   /* the copies are new drawings */
			}).catch(fail);
		});
		api.intercept("create-file", ev => {
			if (ev.file.type !== "folder") { onerror && onerror(new Error("ახალი ნახაზი რედაქტორში იქმნება")); return false; }
			send("fs_mkdir", { path: join(ev.parent, ev.file.name) });
		});
		api.intercept("open-file", ev => {
			const f = api.getFile(ev.id); if (!f || f.type === "folder") return;
			if (f.trashed) { onerror && onerror(new Error(L.first)); return false; }
			if (!ok(f)) { onerror && onerror(new Error(lang === "ka" ? "ეს რედაქტორი ამ ფაილს ვერ გახსნის" : "This editor cannot open this file")); return false; }
			onopen && onopen({ id: f.dbid, name: f.title || f.name, format: f.fmt, folder: f.folder }); return false;
		});
		api.on("select-file", () => { const s = where(); onselect && onselect(s); });
		api.intercept("download-file", ev => {
			const f = api.getFile(ev.id); if (!f) return false;
			call("drawing_get", { id: f.dbid }).then(r => {
				const a = document.createElement("a");
				let raw = r.content; if (r.content_b64) { const t = atob(r.content_b64), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); raw = u; }   /* a container comes as base64 */
				a.href = URL.createObjectURL(new Blob([raw], { type: "application/octet-stream" }));
				a.download = f.name + ".snark"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
			}).catch(fail);
			return false;
		});
	}

	/* the menus without "new file" and "upload": a drawing is made in an editor */
	/* ⚙: the details of the chosen drawing, from the site (dates, author, what is inside) */
	const infoCache = new Map();
	const fmtDate = s => { if (!s) return ""; const d = new Date(String(s).replace(" ", "T")); return isNaN(d) ? s : d.toLocaleString(lang === "ka" ? "ka-GE" : "en-GB", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }); };
	const I = lang === "ka"
		? { kind: "ნახაზი", k2: "2D ნახაზი", k3: "3D დეტალი", created: "შეიქმნა", updated: "შეიცვალა", author: "ავტორი", folder: "საქაღალდე", root: "ზედა დონე", inside: "შიგნით", objs: n => n + " ობიექტი", parts: "ნაწილები", trashed: "ნაგავშია", restoreIn: "დაბრუნდება" }
		: { kind: "Drawing", k2: "2D drawing", k3: "3D part", created: "Created", updated: "Changed", author: "Author", folder: "Folder", root: "top level", inside: "Inside", objs: n => n + " objects", parts: "Parts", trashed: "In the trash", restoreIn: "Goes back to" };
	async function extraInfo(item) {
		if (!item || item.type === "folder" || !item.dbid) return null;
		const key = item.dbid + "|" + (item.date ? +item.date : "");
		if (!infoCache.has(key)) infoCache.set(key, call("fs_info", { id: item.dbid }).catch(() => null));
		const r = await infoCache.get(key); if (!r) return null;
		const o = {};
		o[I.kind] = r.format === "snark3d-state" ? I.k3 : r.format === "snark2d" ? I.k2 : r.format;
		if (r.parts) o[I.parts] = String(r.parts).replace(/snark3d-state/g, "3D").replace(/snark2d/g, "2D");
		if (r.objects !== null && r.objects !== undefined) {
			const k = Object.entries(r.kinds || {}).map(([a, n]) => a + " " + n).join(", ");
			o[I.inside] = I.objs(r.objects) + (k ? " (" + k + ")" : "");
		}
		o[item.trashed ? I.restoreIn : I.folder] = r.folder === "/" ? I.root : r.folder.slice(1).replace(/\//g, " › ");
		o[I.created] = fmtDate(r.created);
		o[I.updated] = fmtDate(r.updated);
		if (r.author) o[I.author] = r.author;
		return o;
	}
	const restore = () => { const ids = where().sel.filter(f => f.trashed).map(f => f.dbid); if (ids.length) call("fs_restore", { ids }).then(reload).catch(fail); };
	const empty = () => { if (confirm(L.emptyq)) call("fs_purge", { all: true }).then(reload).catch(fail); };
	const menu = (mode, item) => {
		const here = fmApi ? where().path : "/";
		if (item && item.id === TRASH) return mode === "add" ? null : [{ id: "empty-trash", text: L.empty, handler: empty }];
		if (inTrash(here) || (item && item.trashed)) {
			if (mode === "add") return null;
			if (mode === "body") return [{ id: "empty-trash", text: L.empty, handler: empty }];
			return [{ id: "restore", text: L.restore, handler: restore }, { comp: "separator" }, { id: "delete", text: L.purge, hotkey: "Delete" }];
		}
		const o = getMenuOptions(mode, item);
		return o ? o.filter(x => x.id !== "add-file" && x.id !== "upload") : o;
	};
	/* a file is shown by what it holds (2D / 3D), not by a picture of a file type */
	function icons(file, size) {
		const w0 = size === "big" ? 64 : 20;
		if (file.thumbUrl && size === "big") return file.thumbUrl;   /* the drawing's own picture, from inside its file */
		if (file.id === TRASH) return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w0}' height='${w0}' viewBox='0 0 64 64'><path d='M14 18h36l-3 40H17z' fill='#dfe3e8' stroke='#6b7380' stroke-width='3'/><path d='M10 14h44M26 14V8h12v6M26 26v24M38 26v24' stroke='#6b7380' stroke-width='3' fill='none'/></svg>`);
		if (file.type === "folder") return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w0}' height='${w0}' viewBox='0 0 64 64'><path d='M4 14a4 4 0 0 1 4-4h16l6 6h26a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z' fill='#f6c453' stroke='#c9962a' stroke-width='3'/></svg>`);
		if (!file.fmt) return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w0}' height='${w0}' viewBox='0 0 64 64'><rect x='12' y='6' width='40' height='52' rx='5' fill='#f2f4f7' stroke='#9aa4b2' stroke-width='3'/><path d='M20 22h24M20 32h24M20 42h16' stroke='#9aa4b2' stroke-width='3'/></svg>`);   /* no file chosen */
		const t = kindOf(file.fmt), big = size === "big", w = big ? 64 : 20;
		const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${w}' viewBox='0 0 64 64'><rect x='8' y='4' width='48' height='56' rx='5' fill='${t === "3D" ? "#e9f0fb" : "#eef6ea"}' stroke='${t === "3D" ? "#2b62b8" : "#3d8a2a"}' stroke-width='3'/><text x='32' y='41' text-anchor='middle' font-family='Arial' font-weight='bold' font-size='${t.length > 2 ? 10 : 20}' fill='${t === "3D" ? "#2b62b8" : "#3d8a2a"}'>${t}</text></svg>`;
		return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
	}
</script>

<div class="snk-fm" bind:this={host}>
{#snippet body()}
	{#if lang === "ka"}
		<Locale words={ka}>
			<Filemanager {data} mode="table" {init} {icons} menuOptions={menu} {extraInfo} />
		</Locale>
	{:else}
		<Locale words={{ filemanager: { "Unknown file": "Snark drawing" } }}>
			<Filemanager {data} mode="table" {init} {icons} menuOptions={menu} {extraInfo} />
		</Locale>
	{/if}
{/snippet}
{#if dark}<WillowDark fonts={false}>{@render body()}</WillowDark>{:else}<Willow fonts={false}>{@render body()}</Willow>{/if}
</div>

<style>
	.snk-fm { height: 100%; }
	.snk-fm :global(.wx-willow-theme), .snk-fm :global(.wx-willow-dark-theme) { height: 100%; }
	.snk-fm :global(.snk-na) { opacity: .38; }
	.snk-fm :global(.snk-hide) { display: none !important; }
	/* a drawing's own picture on its card: larger than the sign */
	.snk-fm :global(img.wx-card-preview[src*="a=thumb"]) { width: 150px !important; height: 150px !important; object-fit: contain; }
	/* ⚙ panel: a smaller picture, the details below it scroll */
	.snk-fm :global(.wx-wrapper) { display: flex; flex-direction: column; }
	.snk-fm :global(.wx-wrapper > .wx-preview) { height: 34%; min-height: 140px; flex: none; }
	.snk-fm :global(.wx-wrapper > .wx-info-panel) { flex: 1; min-height: 0; overflow: auto; }
	/* the chosen file: its name light violet, the rest of the row grey; the folder one is in — light violet in the tree */
	.snk-fm :global(.wx-willow-theme), .snk-fm :global(.wx-willow-dark-theme) {
		--wx-table-select-background: #d6d6d6;
		--wx-table-select-color: #111;
		--wx-table-select-border: none;
		--wx-fm-select-background: #e2d8f7;
	}
	.snk-fm :global(.wx-row.wx-selected .wx-cell:first-child) { background: #e2d8f7; }
	.snk-fm :global(.wx-item.wx-selected) { outline: 2px solid #9b86d6 !important; background: #d6d6d6; }
	.snk-fm :global(.wx-item.wx-selected .wx-info) { background: #e2d8f7; }
	/* only the list and the cards: the two-panel view is not offered */
	.snk-fm :global(button:has(.wxi-view-column)) { display: none !important; }
	/* no "My files" line in the tree: the folders and the trash stand at the top themselves */
	.snk-fm :global(li.wx-folder[data-id=":/"]) { display: none; }
	.snk-fm :global(li.wx-folder:not([data-id=":/"])) { margin-left: -20px; width: calc(100% + 20px); }
</style>
