// Secrets set with `wrangler secret put` (see .dev.vars.example). They aren't
// in wrangler.json, so `wrangler types` doesn't know about them.
declare namespace Cloudflare {
  interface Env {
    LOOPS_API_KEY: string;
    // Cloudflare Access for /admin (see app/lib/admin/auth.server.ts).
    ACCESS_TEAM_DOMAIN?: string;
    ACCESS_AUD?: string;
    ACCESS_DEV_BYPASS?: string;
  }
}
