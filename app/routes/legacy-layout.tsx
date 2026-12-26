import "~/legacy.css";
import { type LinksFunction, Outlet } from "react-router";

/**
 * The shell the old Next.js pages router gave its pages (the experiments and
 * "stack overflow"): their own global reset (in legacy.css, which skips
 * Tailwind's preflight), and a noise background.
 */

// Previously loaded by `styles/fonts.css` in the pages router's `_app`.
export const links: LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,700;1,400;1,700&family=Nunito:ital,wght@0,400;0,700;0,800;0,900;1,400;1,700&display=swap",
  },
];

export default function LegacyLayout() {
  return (
    // `leading-[normal]` undoes the root layout's `leading-relaxed`, which
    // these pages never had.
    <div className="min-h-screen leading-[normal] text-gray12">
      <div className="pointer-events-none fixed inset-0 bg-[url(/noise.png)] mix-blend-hard-light" />
      <Outlet />
    </div>
  );
}
