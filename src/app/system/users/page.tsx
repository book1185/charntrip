import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { changeRole } from "./actions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppHeader } from "@/components/app-header";
import { getLocale } from "@/lib/locale";
import { Eye, Map, ShieldCheck, UsersRound } from "lucide-react";

export const instant = false;

const roleNames = { SUPERADMIN: "Superadmin", ADMIN: "Admin", USER: "Member", VIEWER: "View only" } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (account.role !== "SUPERADMIN" && account.role !== "ADMIN") redirect("/trips");
  const locale = await getLocale();
  const [users, params] = await Promise.all([
    getPrismaClient().user.findMany({ orderBy: { createdAt: "asc" } }),
    searchParams,
  ]);
  const error = params.error === "last" ? "Keep at least one superadmin." : params.error ? "The role could not be changed." : null;
  const roleGuide = [
    { name: "Member", detail: "Plan trips", icon: Map },
    { name: "View only", detail: "Open trips shared with them", icon: Eye },
    { name: "Admin", detail: "View people", icon: UsersRound },
    { name: "Superadmin", detail: "Manage roles", icon: ShieldCheck },
  ];

  return (
    <div className="trips-page system-page">
      <AppHeader language={locale} page="users" account={account} />
      <main className="system-content">
        <div className="users-page-heading">
          <h1>Users</h1>
          <span>{users.length} {users.length === 1 ? "person" : "people"}</span>
        </div>
        {params.saved && <p className="system-notice" role="status">Role updated.</p>}
        {error && <p className="system-notice" role="alert">{error}</p>}
        <div className="users-layout">
          <section className="people-section" aria-labelledby="workspace-members-title">
            <h2 className="sr-only" id="workspace-members-title">Workspace members</h2>
            <div className="users-list">
              {users.map((user) => {
                const initials = user.name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase();
                return <div className="user-row" key={user.id}>
                  <div className="user-identity">
                    <span className="user-avatar" aria-hidden="true">{initials || "?"}</span>
                    <span className="user-identity-copy"><strong>{user.name}</strong><span>{user.email}</span></span>
                  </div>
                  {account.role === "SUPERADMIN" ? <form className="role-form" action={changeRole}>
                    <input type="hidden" name="id" value={user.id} />
                    <label htmlFor={`role-${user.id}`}>Workspace role</label>
                    <Select name="role" defaultValue={user.role} required>
                      <SelectTrigger id={`role-${user.id}`} aria-label={`Role for ${user.email}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{Object.entries(roleNames).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button type="submit" className="role-save">Save changes</Button>
                  </form> : <span className="role-label">{roleNames[user.role]}</span>}
                </div>;
              })}
            </div>
          </section>
          <aside className="role-guide" aria-labelledby="role-guide-title">
            <div className="role-guide-heading">
              <h2 id="role-guide-title">Access levels</h2>
              <p>What each role can do</p>
            </div>
            <ul className="role-explanation">
              {roleGuide.map(({ name, detail, icon: Icon }) => <li key={name}>
                <span className="role-icon"><Icon size={17} aria-hidden="true" /></span>
                <span className="role-explanation-copy"><strong>{name}</strong><span>{detail}</span></span>
              </li>)}
            </ul>
          </aside>
        </div>
      </main>
    </div>
  );
}
