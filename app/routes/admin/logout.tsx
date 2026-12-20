import { redirect } from "react-router";
import { clearSessionCookie } from "~/lib/admin/auth.server";

export function action() {
  return redirect("/admin/login", {
    headers: { "Set-Cookie": clearSessionCookie() },
  });
}

export function loader() {
  return redirect("/admin");
}
