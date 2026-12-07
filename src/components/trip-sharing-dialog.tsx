"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Share2, Trash2 } from "lucide-react";
import { shareTrip, updateTripShare, removeTripShare } from "@/app/trips/actions";
import { AppDialog } from "@/components/ui/app-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, type Confirmation } from "@/components/ui/confirm-dialog";
import { Dialog, DialogClose, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, OverflowMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { translate } from "@/lib/messages";

type ShareRole = "COLLABORATOR" | "VIEW_ONLY";
export type TripShareMember = { userId: string; role: ShareRole; user: { name: string; email: string } };

function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase();
}

export function TripSharingDialog({ tripId, tripTitle, ownerName, shares, locale, inline = false }: {
  tripId: string;
  tripTitle: string;
  ownerName: string;
  shares: TripShareMember[];
  locale: string;
  inline?: boolean;
}) {
  const thai = locale === "th";
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("VIEW_ONLY");
  const [pending, setPending] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [memberRoles, setMemberRoles] = useState<Record<string, ShareRole>>({});
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  function errorMessage(error: string) {
    const key = error === "sign_in" ? "shareErrorSignIn"
      : error === "forbidden" ? "shareErrorOwnerOnly"
      : error === "account_not_found" ? "shareErrorAccountNotFound"
      : error === "share_not_found" ? "shareErrorAccessNotFound"
      : error === "invalid" ? "shareErrorInvalid"
      : "shareErrorFailed";
    return translate(thai, "workspaceTrips", key);
  }

  async function addShare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    try {
      const result = await shareTrip({ tripId, email, role });
      if (!result.ok) {
        toast({ kind: "error", message: errorMessage(result.error) });
        return;
      }
      toast({ kind: "success", message: translate(locale, "workspaceTrips", "tripShared") });
      setEmail("");
      router.refresh();
    } catch {
      toast({ kind: "error", message: translate(thai, "workspaceTrips", "shareErrorFailed") });
    } finally {
      setPending(false);
    }
  }

  async function saveRole(member: TripShareMember, nextRole: ShareRole) {
    const currentRole = memberRoles[member.userId] ?? member.role;
    if (savingId || nextRole === currentRole) return;
    setMemberRoles((current) => ({ ...current, [member.userId]: nextRole }));
    setSavingId(member.userId);
    try {
      const result = await updateTripShare({ tripId, userId: member.userId, role: nextRole });
      if (!result.ok) {
        setMemberRoles((current) => ({ ...current, [member.userId]: member.role }));
        toast({ kind: "error", message: errorMessage(result.error) });
        return;
      }
      toast({ kind: "success", message: translate(locale, "workspaceTrips", "accessUpdated") });
      router.refresh();
    } catch {
      setMemberRoles((current) => ({ ...current, [member.userId]: member.role }));
      toast({ kind: "error", message: translate(thai, "workspaceTrips", "shareErrorFailed") });
    } finally {
      setSavingId(null);
    }
  }

  function confirmRemoval(member: TripShareMember) {
    setConfirmation({
      title: translate(locale, "workspaceTrips", "removeAccessTitle", { name: member.user.name }),
      description: translate(thai, "workspaceTrips", "removeAccessDescription", { email: member.user.email, tripTitle }),
      actionLabel: translate(thai, "workspaceTrips", "removeAccess"),
      successMessage: translate(thai, "workspaceTrips", "accessRemoved"),
      run: async () => {
        const result = await removeTripShare({ tripId, userId: member.userId });
        if (!result.ok) return { ok: false, errorMessage: errorMessage(result.error) };
        router.refresh();
        return { ok: true };
      },
    });
  }

  const accessPanel = <div className="trip-sharing-body">
          <form className="trip-share-add" onSubmit={addShare}>
            <label className="app-field trip-share-email" htmlFor={`share-email-${tripId}`}>
              <span className="sr-only">{translate(thai, "workspaceTrips", "personEmail")}</span>
              <Input id={`share-email-${tripId}`} type="email" autoComplete="email" maxLength={254} required value={email}
                onChange={(event) => setEmail(event.target.value)} placeholder={translate(thai, "workspaceTrips", "addPeopleByEmail")} disabled={pending} />
            </label>
            <div className="trip-share-invite-role">
              <label className="trip-share-access-label" htmlFor={`invite-access-${tripId}`}>{translate(thai, "workspaceTrips", "accessLevel")}</label>
              <Select value={role} onValueChange={(value) => setRole(value as ShareRole)} disabled={pending}>
                <SelectTrigger id={`invite-access-${tripId}`}><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="COLLABORATOR">{translate(thai, "workspaceTrips", "collaborator")}</SelectItem>
                  <SelectItem value="VIEW_ONLY">{translate(thai, "workspaceTrips", "viewOnly")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={pending || !email.trim()}>{pending ? translate(thai, "workspaceTrips", "sharingAccess") : translate(thai, "workspaceTrips", "share")}</Button>
          </form>

          <section className="trip-share-members" aria-labelledby={`shared-people-${tripId}`}>
            <div className={`trip-share-members-heading${inline ? " sr-only" : ""}`}><h2 id={`shared-people-${tripId}`}>{translate(thai, "workspaceTrips", "peopleWithAccess")}</h2><span>{shares.length + 1}</span></div>
            <div className="trip-share-member-list">
              <div className="trip-share-member trip-share-owner">
                <span className="trip-share-avatar" aria-hidden="true">{initials(ownerName) || "?"}</span>
                <span className="trip-share-member-copy"><strong>{ownerName}</strong><small>{translate(thai, "workspaceTrips", "tripOwner")}</small></span>
                <span className="trip-share-owner-label">{translate(thai, "workspaceTrips", "owner")}</span>
              </div>
              {shares.map((member) => {
                const currentRole = memberRoles[member.userId] ?? member.role;
                return <div className="trip-share-member" key={member.userId}>
                  <span className="trip-share-avatar" aria-hidden="true">{initials(member.user.name) || "?"}</span>
                  <span className="trip-share-member-copy"><strong>{member.user.name}</strong><small>{member.user.email}</small></span>
                  <div className="trip-share-member-actions">
                    <Select value={currentRole} onValueChange={(value) => void saveRole(member, value as ShareRole)} disabled={Boolean(savingId)}>
                      <SelectTrigger aria-label={translate(thai, "workspaceTrips", "accessForEmail", { email: member.user.email })}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="COLLABORATOR">{translate(thai, "workspaceTrips", "collaborator")}</SelectItem>
                        <SelectItem value="VIEW_ONLY">{translate(thai, "workspaceTrips", "viewOnly")}</SelectItem>
                      </SelectContent>
                    </Select>
                    <DropdownMenu>
                      <OverflowMenuTrigger label={translate(thai, "workspaceTrips", "moreOptionsForEmail", { email: member.user.email })} className="trip-share-overflow" />
                      <DropdownMenuContent>
                        <DropdownMenuItem className="text-destructive" onSelect={() => confirmRemoval(member)}><Trash2 aria-hidden="true" />{translate(thai, "workspaceTrips", "removeAccess")}</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  {savingId === member.userId && <span className="sr-only" role="status">{translate(thai, "workspaceTrips", "savingAccess")}</span>}
                </div>;
              })}
            </div>
          </section>
        </div>;

  return <>
    {inline ? accessPanel : <Dialog open={open} onOpenChange={(value) => { if (!pending && !savingId) setOpen(value); }}>
      <DialogTrigger asChild>
        <Button className="trip-share-trigger" variant="ghost" size="icon" aria-label={`${translate(thai, "workspaceTrips", "share")} ${tripTitle}`}>
          <Share2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <AppDialog className="trip-sharing-dialog" title={translate(locale, "workspaceTrips", "shareTriptitle", { tripTitle })}
        description={translate(thai, "workspaceTrips", "shareTripDescription")}
        closeLabel={translate(thai, "actionDialog", "close")} closeDisabled={pending || Boolean(savingId)}
        onPointerDownCapture={(event) => { event.currentTarget.dataset.inputModality = "pointer"; }}
        onKeyDownCapture={(event) => {
          if (["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " "].includes(event.key)) {
            event.currentTarget.dataset.inputModality = "keyboard";
          }
        }}>
        <div className="app-dialog-body">{accessPanel}</div>
        <div className="app-dialog-footer trip-sharing-footer">
          <DialogClose asChild><Button variant="outline" type="button">{translate(thai, "actionDialog", "done")}</Button></DialogClose>
        </div>
      </AppDialog>
    </Dialog>}
    <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} locale={locale} />
  </>;
}
