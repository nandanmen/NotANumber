import "~/app.css";
import { Outlet, isRouteErrorResponse, useRouteError } from "react-router";

export function meta() {
  return [
    { title: "Admin · Not a Number" },
    { name: "robots", content: "noindex" },
  ];
}

export default function AdminLayout() {
  return (
    <main className="min-h-screen bg-gray-2 text-gray-12">
      <Outlet />
    </main>
  );
}

// Shows why access was refused (e.g. Access isn't configured) instead of the
// site's generic error page.
export function ErrorBoundary() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? typeof error.data === "string"
      ? error.data
      : error.statusText
    : "Something went wrong.";
  const status = isRouteErrorResponse(error) ? error.status : 500;
  return (
    <main className="min-h-screen bg-gray-2 text-gray-12 grid place-items-center px-5">
      <div className="max-w-md grid gap-2 text-center">
        <h1 className="text-xl font-medium">
          {status === 403 ? "No access" : "Error"}
        </h1>
        <p className="text-gray-11">{message}</p>
      </div>
    </main>
  );
}
