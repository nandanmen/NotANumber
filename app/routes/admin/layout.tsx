import "~/app.css";
import { Outlet } from "react-router";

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
