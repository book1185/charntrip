import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { WorkspaceFrame } from "@/components/workspace-frame";
import { getCurrentAccount } from "@/lib/accounts";
import { getLocale } from "@/lib/locale";

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const [account, language] = await Promise.all([getCurrentAccount(), getLocale()]);
  if (!account) redirect("/login");

  return (
    <WorkspaceFrame header={<AppHeader language={language} page="trips" account={account} />}>
      {children}
    </WorkspaceFrame>
  );
}
