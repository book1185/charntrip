import type { ReactNode } from "react";
import type { UserRole } from "@/generated/prisma/enums";
import Link from "next/link";
import { ChevronDown, Globe2, LogOut, Map, UserRound, UsersRound } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LanguageSelect } from "@/components/language-select";
import { HeaderSurface } from "@/components/header-surface";
import { getMessages, type Locale } from "@/lib/locale";

type HeaderPage = "home" | "auth" | "trips" | "trip" | "users";

type AppHeaderProps = {
  language: Locale;
  page: HeaderPage;
  account?: { name: string; role: UserRole } | null;
  tripSwitcher?: ReactNode;
};

function WorkspaceLinks({ language, page, role, inMenu = false }: {
  language: Locale;
  page: HeaderPage;
  role: UserRole;
  inMenu?: boolean;
}) {
  const t = getMessages(language);
  const links = [
    { href: "/trips", label: role === "VIEWER" ? t.sharedTrips : t.myTrips, icon: Map, current: page === "trips" ? "page" : page === "trip" ? "location" : undefined },
  ] as const;
  const usersLink = { href: "/system/users", label: t.manageUsers, icon: UsersRound, current: page === "users" ? "page" : undefined } as const;
  const destinations = role === "SUPERADMIN" || role === "ADMIN" ? [...links, usersLink] : links;

  return (
    <nav className={inMenu ? "account-navigation" : "workspace-navigation"} aria-label={t.workspaceNavigation}>
      {destinations.map(({ href, label, icon: Icon, current }) => {
        const link = <Link key={href} className="navigation-link" href={href} aria-current={current}><Icon size={16} aria-hidden="true" />{label}</Link>;
        return inMenu ? <PopoverClose key={href} asChild>{link}</PopoverClose> : link;
      })}
    </nav>
  );
}

export function AppHeader({ language, page, account, tripSwitcher }: AppHeaderProps) {
  const t = getMessages(language);
  const initial = Array.from(account?.name.trim() ?? "")[0]?.toLocaleUpperCase();
  return (
    <HeaderSurface page={page}>
      <div className="app-header-inner">
        <Brand label={t.backHome} />
        {account && <WorkspaceLinks language={language} page={page} role={account.role} />}
        <div className="app-header-actions">
          {tripSwitcher}
          {account ? (
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" variant="ghost" className="account-trigger" aria-label={t.account}>
                  <span className="account-avatar" aria-hidden="true">{initial || <UserRound />}</span>
                  <span className="account-trigger-name">{account.name}</span>
                  <ChevronDown aria-hidden="true" className="account-trigger-chevron size-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="account-panel" aria-label={t.account} align="end">
                <div className="account-panel-identity">
                  <span className="account-avatar" aria-hidden="true">{initial || <UserRound size={16} />}</span>
                  <strong>{account.name}</strong>
                </div>
                <WorkspaceLinks language={language} page={page} role={account.role} inMenu />
                <div className="account-language">
                  <Globe2 size={16} aria-hidden="true" />
                  <span>{t.language}</span>
                  <LanguageSelect language={language} />
                </div>
                <form action="/auth/signout" method="post">
                  <Button className="navigation-link account-signout" type="submit" variant="ghost">
                    <LogOut aria-hidden="true" />{t.signOut}
                  </Button>
                </form>
              </PopoverContent>
            </Popover>
          ) : (
            <>
              <LanguageSelect language={language} />
              {page === "home" && <Button variant="outline" className="public-signin" asChild><Link href="/login">{t.logIn}</Link></Button>}
            </>
          )}
        </div>
      </div>
    </HeaderSurface>
  );
}
