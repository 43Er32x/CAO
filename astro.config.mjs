import { defineConfig } from "astro/config";
import node from "@astrojs/node";

// Proposition de refonte « 2027 » du CA Orsay Natation : pages statiques + espace compte rendu par le serveur Node.
export default defineConfig({
  site: "https://cao.getyourunicorn.com",
  output: "static",
  adapter: node({ mode: "standalone" }),
  trailingSlash: "ignore",
  build: { format: "directory" },
  // Vérification d'origine faite à la main (lib/auth.ts), le site étant derrière nginx et Cloudflare
  security: { checkOrigin: false },
});
