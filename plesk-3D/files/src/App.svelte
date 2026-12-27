<script>
	/* the file window of googuly (SVAR File Manager, MIT): our drawings as files, folders only in our database.
	   Every change is made on the screen at once and sent to the site; if the site refuses, the list is read again. */
	import { Filemanager, Willow, getMenuOptions } from "@svar-ui/svelte-filemanager";
	import { Locale } from "@svar-ui/svelte-core";
	import ka from "./ka.js";
	import "./icons.css";   /* the small signs of the window, without the SVAR icon font from its CDN */

	let { call, onopen, onerror, lang = "ka" } = $props();
	let data = $state([]);
	let fmApi = null;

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
			out.push({ id, type: "file", size: f.size, date: new Date(f.updated.replace(" ", "T")), dbid: f.id, fmt: f.format });
		}
		return out;
	}
	export async function reload() {
		try { data = build(await call("fs_list", {})); }
		catch (e) { onerror && onerror(e); }
	}
	reload();

	const pathOf = id => id;                                        /* folder ids are their paths */
	const join = (parent, name) => (parent === "/" ? "" : parent) + "/" + name;
	const fail = e => { onerror && onerror(e); reload(); };
	const send = (a, b) => call(a, b).catch(fail);

	function init(api) {
		fmApi = api;
		/* what was there before a change (after it, the old ids are gone) */
		api.intercept("delete-files", ev => {
			const files = [], folders = [];
			for (const id of ev.ids) { const f = api.getFile(id); if (!f) continue; f.type === "folder" ? folders.push(pathOf(id)) : files.push(f.dbid); }
			send("fs_delete", { ids: files, folders });
		});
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
		api.intercept("open-file", ev => { const f = api.getFile(ev.id); if (f && f.type !== "folder") { onopen && onopen({ id: f.dbid, name: f.name, format: f.fmt }); return false; } });
		api.intercept("download-file", ev => {
			const f = api.getFile(ev.id); if (!f) return false;
			call("drawing_get", { id: f.dbid }).then(r => {
				const a = document.createElement("a");
				a.href = URL.createObjectURL(new Blob([r.content], { type: "application/octet-stream" }));
				a.download = f.name + ".snark"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
			}).catch(fail);
			return false;
		});
	}

	/* the menus without "new file" and "upload": a drawing is made in an editor */
	const menu = (mode, item) => {
		const o = getMenuOptions(mode, item);
		return o ? o.filter(x => x.id !== "add-file" && x.id !== "upload") : o;
	};
	/* a file is shown by what it holds (2D / 3D), not by a picture of a file type */
	function icons(file, size) {
		const w0 = size === "big" ? 64 : 20;
		if (file.type === "folder") return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w0}' height='${w0}' viewBox='0 0 64 64'><path d='M4 14a4 4 0 0 1 4-4h16l6 6h26a4 4 0 0 1 4 4v32a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z' fill='#f6c453' stroke='#c9962a' stroke-width='3'/></svg>`);
		if (!file.fmt) return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w0}' height='${w0}' viewBox='0 0 64 64'><rect x='12' y='6' width='40' height='52' rx='5' fill='#f2f4f7' stroke='#9aa4b2' stroke-width='3'/><path d='M20 22h24M20 32h24M20 42h16' stroke='#9aa4b2' stroke-width='3'/></svg>`);   /* no file chosen */
		const t = kindOf(file.fmt), big = size === "big", w = big ? 64 : 20;
		const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${w}' viewBox='0 0 64 64'><rect x='8' y='4' width='48' height='56' rx='5' fill='${t === "3D" ? "#e9f0fb" : "#eef6ea"}' stroke='${t === "3D" ? "#2b62b8" : "#3d8a2a"}' stroke-width='3'/><text x='32' y='41' text-anchor='middle' font-family='Arial' font-weight='bold' font-size='${t.length > 2 ? 10 : 20}' fill='${t === "3D" ? "#2b62b8" : "#3d8a2a"}'>${t}</text></svg>`;
		return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
	}
</script>

<Willow fonts={false}>
	{#if lang === "ka"}
		<Locale words={ka}>
			<Filemanager {data} mode="table" {init} {icons} menuOptions={menu} />
		</Locale>
	{:else}
		<Locale words={{ filemanager: { "Unknown file": "Snark drawing" } }}>
			<Filemanager {data} mode="table" {init} {icons} menuOptions={menu} />
		</Locale>
	{/if}
</Willow>
