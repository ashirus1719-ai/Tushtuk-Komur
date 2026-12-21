import { Suspense, type ReactNode } from "react";
import { getAdmin } from "@/lib/admin/auth";
import { logout } from "../actions/auth";
import AdminNav from "../_components/AdminNav";

// The shell only shows who is signed in. It is not a gate: each page and action checks the session itself.
async function Account() {
  const admin = await getAdmin();
  if (!admin) return null;
  return (
    <form action={logout} className="account">
      <span className="muted">{admin.login}</span>
      <button type="submit" className="btn btn-quiet">Выйти</button>
    </form>
  );
}

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <header className="topbar">
        <p className="brand">Түштүк көмүр <span>админка</span></p>
        <Suspense fallback={null}>
          <Account />
        </Suspense>
      </header>
      <AdminNav />
      <main className="panel">{children}</main>
    </div>
  );
}
