import { getMessages, translate } from "@/lib/messages";
import { redirect } from "next/navigation";
import { getCurrentAccount } from "@/lib/accounts";
import { getPrismaClient } from "@/lib/prisma";
import { changeRole } from "@/app/system/users/actions";
import { WorkspaceList } from "@/components/workspace-list";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getLocale } from "@/lib/locale";
import { ChevronDown, Eye, Map, ShieldCheck, UsersRound } from "lucide-react";
import { ToastOnMount } from "@/components/ui/toast";

export const instant = false;

const roleIds = ["SUPERADMIN", "ADMIN", "USER", "VIEWER"] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const account = await getCurrentAccount();
  if (!account) redirect("/login");
  if (account.role !== "SUPERADMIN" && account.role !== "ADMIN") redirect("/trips");
  const locale = await getLocale();
  const thai = locale === "th";
  const { workspaceUsers: copy, workspaceSearch } = getMessages(locale).copy;
  const { roles } = copy;
  const [users, params] = await Promise.all([
    getPrismaClient().user.findMany({ orderBy: { createdAt: "asc" } }),
    searchParams,
  ]);
  const error = params.error === "last" ? (translate(thai, "workspaceUsers", "keepAtLeastOneSuperadmin")) : params.error ? (translate(thai, "workspaceUsers", "theRoleCouldNotBeChanged")) : null;
  const roleGuide = [
    { key: "USER", detail: translate(thai, "workspaceUsers", "planTrips"), icon: Map },
    { key: "VIEWER", detail: translate(thai, "workspaceUsers", "openTripsSharedWithThem"), icon: Eye },
    { key: "ADMIN", detail: translate(thai, "workspaceUsers", "viewPeople"), icon: UsersRound },
    { key: "SUPERADMIN", detail: translate(thai, "workspaceUsers", "manageRoles"), icon: ShieldCheck },
  ];

  return (
      <main className="system-content">
        <div className="users-page-heading">
          <h1>{translate(thai, "workspaceUsers", "users")}</h1>
          <span>{translate(locale, "workspaceUsers", users.length === 1 ? "onePerson" : "manyPeople", { count: users.length })}</span>
        </div>
        {(params.saved || error) && <ToastOnMount message={error ?? translate(thai, "workspaceUsers", "roleUpdated")} kind={error ? "error" : "success"} clearParams="saved,error" />}
        <div className="users-layout">
          <section className="people-section" aria-labelledby="workspace-members-title">
            <h2 className="sr-only" id="workspace-members-title">{translate(thai, "workspaceUsers", "workspaceMembers")}</h2>
            <WorkspaceList className="users-list" locale={locale} searchLabel={copy.findAPerson} clearLabel={workspaceSearch.clear} emptyLabel={copy.noMatchingPeople} entries={users.map((user) => {
                const initials = user.name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase();
                return { id: user.id, terms: [user.name, user.email, roles[user.role]], content: <div className="user-row">
                  <div className="user-identity">
                    <span className="user-avatar" aria-hidden="true">{initials || "?"}</span>
                    <span className="user-identity-copy"><strong>{user.name}</strong><span>{user.email}</span></span>
                  </div>
                  {account.role === "SUPERADMIN" ? <details className="task-options role-options">
                    <summary>{roles[user.role]}<ChevronDown size={16} aria-hidden="true" /></summary>
                    <form className="role-form" action={changeRole}>
                      <input type="hidden" name="id" value={user.id} />
                      <label htmlFor={`role-${user.id}`}>{translate(thai, "workspaceUsers", "workspaceRole")}</label>
                      <Select name="role" defaultValue={user.role} required>
                        <SelectTrigger id={`role-${user.id}`} aria-label={translate(thai, "workspaceUsers", "roleForUseremail", { userEmail: user.email })}><SelectValue /></SelectTrigger>
                        <SelectContent>{roleIds.map((role) => <SelectItem key={role} value={role}>{roles[role]}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button type="submit" variant="outline" className="role-save">{translate(thai, "workspaceUsers", "saveChanges")}</Button>
                    </form>
                  </details> : <span className="role-label">{roles[user.role]}</span>}
                </div> };
              })} />
          </section>
          <details className="role-guide task-options">
            <summary>{translate(thai, "workspaceUsers", "accessLevels")}<ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="role-guide-heading">
              <p>{translate(thai, "workspaceUsers", "whatEachRoleCanDo")}</p>
            </div>
            <ul className="role-explanation">
              {roleGuide.map(({ key, detail, icon: Icon }) => <li key={key}>
                <span className="role-icon"><Icon size={17} aria-hidden="true" /></span>
                <span className="role-explanation-copy"><strong>{roles[key as keyof typeof roles]}</strong><span>{detail}</span></span>
              </li>)}
            </ul>
          </details>
        </div>
      </main>
  );
}
