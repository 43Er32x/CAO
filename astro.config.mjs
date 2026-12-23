import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

// Scripts « is:inline » (non traités par Astro) : leurs empreintes sont ajoutées à la CSP
const empreintesInline = ["src/layouts/Base.astro", "src/components/Bienvenue.astro"].flatMap((f) =>
  [...readFileSync(new URL(f, import.meta.url), "utf8").matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)].map(
    (m) => "sha256-" + createHash("sha256").update(m[1]).digest("base64"),
  ),
);

// Proposition de refonte « 2027 » du CA Orsay Natation : pages statiques + espace compte rendu par le serveur Node.
export default defineConfig({
  site: "https://cao.getyourunicorn.com",
  output: "static",
  adapter: node({ mode: "standalone" }),
  trailingSlash: "ignore",
  build: { format: "directory" },
  // Vérification d'origine faite à la main (lib/auth.ts), le site étant derrière nginx et Cloudflare
  security: {
    checkOrigin: false,
    // CSP : seuls les scripts émis par Astro (empreintes calculées au build) s'exécutent ; styles en ligne permis
    csp: {
      directives: ["object-src 'none'", "base-uri 'self'", "form-action 'self' https://accounts.google.com https://appleid.apple.com"],
      scriptDirective: { resources: ["'self'"], hashes: empreintesInline },
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
  // Pas d'optimisation d'images à la volée : l'endpoint /_image est désactivé
  image: { service: { entrypoint: "astro/assets/services/noop" } },
});
