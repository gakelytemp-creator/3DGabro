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
	});
	fix();
	const mo = new MutationObserver(fix); mo.observe(el, { childList: true, subtree: true });
	return mo;
}
/* SnarkFiles.mountFiles(el, { call(action, body) → Promise, onopen({id,name,format}), onerror(e), lang }) → { reload(), destroy() } */
export function mountFiles(el, opts) {
	const app = mount(App, { target: el, props: opts });
	const mo = noAutofill(el);
	return { reload: () => app.reload(), destroy: () => { mo.disconnect(); unmount(app); } };
}
