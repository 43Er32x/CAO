import { defineConfig } from "astro/config";

// Proposition de refonte « 2027 » du site du CA Orsay Natation : site statique, publié sur cao.getyourunicorn.com.
export default defineConfig({
  site: "https://cao.getyourunicorn.com",
  trailingSlash: "ignore",
  build: { format: "directory" },
});
