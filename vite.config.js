import { defineConfig } from "vite";

// GitHub Pages serves project sites from /<repo>/, so CI builds with that base.
// Local dev and preview keep the site at /.
export default defineConfig({
  base: process.env.GITHUB_ACTIONS === "true" ? "/beta-space/" : "/",
});
