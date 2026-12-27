import { mount, unmount } from "svelte";
import App from "./App.svelte";
/* SnarkFiles.mount(el, { call(action, body) → Promise, onopen({id,name,format}), onerror(e), lang }) → { reload(), destroy() } */
export function mountFiles(el, opts) {
	const app = mount(App, { target: el, props: opts });
	return { reload: () => app.reload(), destroy: () => unmount(app) };
}
