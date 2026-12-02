"use client";

/**
 * The co-teacher's side of an invite: invitations addressed to their email
 * (accept / decline), and what an invite link says when it can't be accepted
 * from this account (wrong Google account, expired, revoked, already teaching).
 */

import { useState } from "react";
import { AlertCircle, MailOpen } from "lucide-react";
import { ClassroomError } from "@/lib/classroom/api";
import type { CoTeacherInvitePreview, ReceivedCoTeacherInvite } from "@/types/classroom";
import { Button } from "@/components/teacher-ui/button";
import { Card, CardContent } from "@/components/teacher-ui/card";
import { cn } from "@/components/teacher-ui/cn";
import { sentence } from "./status";

export function ReceivedInvites({ invites, highlightId, onAccept, onDecline }: {
  invites: ReceivedCoTeacherInvite[];
  /** The invite the teacher arrived through (/teach/invite/<id>). */
  highlightId?: string;
  onAccept: (invite: ReceivedCoTeacherInvite) => Promise<void>;
  onDecline: (invite: ReceivedCoTeacherInvite) => Promise<void>;
}) {
  if (invites.length === 0) return null;
  return (
    <section aria-label="Co-teaching invitations" className="mx-auto flex w-full max-w-7xl flex-col gap-3">
      {invites.map((invite) => (
        <InviteCard key={invite.id} invite={invite} highlight={invite.id === highlightId} onAccept={onAccept} onDecline={onDecline} />
      ))}
    </section>
  );
}

function InviteCard({ invite, highlight, onAccept, onDecline }: {
  invite: ReceivedCoTeacherInvite;
  highlight: boolean;
  onAccept: (invite: ReceivedCoTeacherInvite) => Promise<void>;
  onDecline: (invite: ReceivedCoTeacherInvite) => Promise<void>;
}) {
  const [busy, setBusy] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function act(kind: "accept" | "decline") {
    setBusy(kind);
    setError(null);
    try {
      await (kind === "accept" ? onAccept(invite) : onDecline(invite));
    } catch (e) {
      setError(e instanceof ClassroomError ? sentence(e.message) : "Something went wrong.");
      setBusy(null);
    }
  }
  return (
    <Card className={cn("gap-0 py-4", highlight && "ring-2 ring-tc-chart-1")}>
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tc-muted">
          <MailOpen className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm">
            <span className="font-medium">{invite.ownerName}</span> invited you to co-teach{" "}
            <span className="font-medium">{invite.classroomName}</span>
          </div>
          <div className="text-xs text-tc-muted-foreground">
            {invite.ownerSchool && <>{invite.ownerSchool} · </>}
            {invite.studentCount} {invite.studentCount === 1 ? "student" : "students"} · You&apos;ll see their progress. {invite.ownerName} keeps managing the class.
          </div>
          {error && <p className="mt-1 text-xs text-tc-destructive">{error}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" disabled={busy !== null} onClick={() => void act("decline")}>
            {busy === "decline" ? "Declining…" : "Decline"}
          </Button>
          <Button disabled={busy !== null} onClick={() => void act("accept")}>
            {busy === "accept" ? "Joining…" : "Accept"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export type InviteLinkState = CoTeacherInvitePreview | "gone";

/** Why the invite link in the URL can't be accepted here, and what to do about it. */
export function InviteLinkNotice({ state, email, onSwitchAccount, onDismiss }: {
  state: InviteLinkState;
  email: string;
  onSwitchAccount: () => void;
  onDismiss: () => void;
}) {
  let title: string;
  let body: string;
  let switchAccount = false;
  if (state === "gone") {
    title = "This invite link no longer works";
    body = "It was revoked, declined, or already used. Ask the class owner to send a new one.";
  } else if (state.alreadyTeaching) {
    title = `You already teach ${state.classroomName}`;
    body = "It's in your class list.";
  } else if (!state.forYou) {
    title = `This invite is for ${state.invitedEmailHint}`;
    body = `${state.ownerName} invited a different Google account to co-teach ${state.classroomName}. You're signed in as ${email}. Switch to the invited account to accept.`;
    switchAccount = true;
  } else {
    title = "This invite has expired";
    body = `Ask ${state.ownerName} to invite you to ${state.classroomName} again.`;
  }
  return (
    <Card role="status" className="mx-auto w-full max-w-7xl gap-0 border-tc-warning/50 py-4">
      <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <AlertCircle className="size-5 shrink-0 text-tc-warning" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium">{title}</div>
          <p className="text-xs text-tc-muted-foreground">{body}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="ghost" onClick={onDismiss}>Dismiss</Button>
          {switchAccount && <Button variant="outline" onClick={onSwitchAccount}>Switch account</Button>}
        </div>
      </CardContent>
    </Card>
  );
}
