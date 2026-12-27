import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
export default defineConfig({
	plugins: [svelte()],
	build: {
		lib: { entry: "src/main.js", name: "SnarkFiles", formats: ["iife"], fileName: () => "files.js" },
		cssCodeSplit: false, outDir: "dist", emptyOutDir: true,
		rollupOptions: { output: { assetFileNames: "files.[ext]" } },
	},
});
