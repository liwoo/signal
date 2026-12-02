"use client";

/**
 * Co-teachers for one class. The owner invites colleagues by email (up to
 * MAX_CO_TEACHERS, pending invites included), shares the invite link, revokes
 * invites and removes co-teachers. A co-teacher sees who else teaches the
 * class and can leave it.
 *
 * SIGNAL doesn't send email: the owner shares the invite link themselves
 * (WhatsApp, email, text). The link only works for the invited Google account.
 */

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, LogOut, Mail, Send, Share2, UserMinus, X } from "lucide-react";
import {
  ClassroomError,
  deleteInvite,
  inviteCoTeacher,
  listClassroomTeachers,
  listSentInvites,
  removeCoTeacher,
} from "@/lib/classroom/api";
import {
  MAX_CO_TEACHERS,
  type Classroom,
  type ClassroomTeacher,
  type SentCoTeacherInvite,
} from "@/types/classroom";
import { Badge } from "@/components/teacher-ui/badge";
import { Button } from "@/components/teacher-ui/button";
import { Input, Label } from "@/components/teacher-ui/input";
import { Avatar, Separator, Skeleton } from "@/components/teacher-ui/misc";
import { Dialog } from "@/components/teacher-ui/overlay";
import { sentence } from "./status";

export function inviteLink(origin: string, inviteId: string): string {
  return `${origin}/teach/invite/${inviteId}`;
}

function daysLeft(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

function errorText(e: unknown, fallback: string): string {
  return e instanceof ClassroomError ? sentence(e.message) : fallback;
}

export function TeachersDialog({ classroom, userId, onClose, onLeft }: {
  classroom: Classroom;
  userId: string;
  onClose: () => void;
  /** A co-teacher left the class — the dashboard drops it. */
  onLeft: () => void;
}) {
  const isOwner = classroom.role === "owner";
  const [origin] = useState(() => window.location.origin);
  const [teachers, setTeachers] = useState<ClassroomTeacher[] | null>(null);
  const [invites, setInvites] = useState<SentCoTeacherInvite[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  /** The invite just created — its link is shown front and centre to share. */
  const [justSent, setJustSent] = useState<{ id: string; email: string } | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(
    () =>
      Promise.all([
        listClassroomTeachers(classroom.id),
        isOwner ? listSentInvites(classroom.id) : Promise.resolve([]),
      ]).then(
        ([t, i]) => {
          setTeachers(t);
          setInvites(i);
          setError(null);
        },
        (e) => {
          setTeachers((cur) => cur ?? []);
          setError(errorText(e, "Couldn't load this class's teachers."));
        },
      ),
    [classroom.id, isOwner],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const coTeachers = (teachers ?? []).filter((t) => !t.isOwner);
  const liveInvites = invites.filter((i) => daysLeft(i.expiresAt) > 0);
  const seatsUsed = coTeachers.length + liveInvites.length;
  const seatsLeft = Math.max(0, MAX_CO_TEACHERS - seatsUsed);

  async function run(action: () => Promise<void>, fallback: string) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorText(e, fallback));
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="Co-teachers"
      description={
        isOwner
          ? `Share this class with up to ${MAX_CO_TEACHERS} colleagues. They see the same roster and progress you do. Only you can change the class or remove students.`
          : `You co-teach this class with ${classroom.ownerName}. You see the same roster and progress; ${classroom.ownerName} manages the class.`
      }
      className="max-h-[90dvh] overflow-y-auto"
    >
      {teachers === null ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : (
        <ul className="flex flex-col gap-1" aria-label="Teachers of this class">
          {teachers.map((t) => {
            const isMe = t.teacherId === userId;
            return (
              <li key={t.teacherId} className="flex items-center gap-3 rounded-md py-1.5">
                <Avatar name={t.fullName || t.email || "?"} src={t.avatarUrl} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span className="truncate">{t.fullName || t.email}</span>
                    {isMe && <span className="text-xs font-normal text-tc-muted-foreground">(you)</span>}
                  </div>
                  <div className="truncate text-xs text-tc-muted-foreground">{t.email ?? t.school}</div>
                </div>
                {t.isOwner ? (
                  <Badge variant="secondary">Owner</Badge>
                ) : isOwner ? (
                  confirming === t.teacherId ? (
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>Keep</Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() =>
                          void run(async () => {
                            await removeCoTeacher(classroom.id, t.teacherId);
                            setConfirming(null);
                            await load();
                          }, "Couldn't remove the co-teacher.")
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ) : (
                    <Button size="icon-sm" variant="ghost" aria-label={`Remove ${t.fullName}`} title="Remove co-teacher" onClick={() => setConfirming(t.teacherId)}>
                      <UserMinus />
                    </Button>
                  )
                ) : (
                  <Badge variant="outline" className="text-tc-muted-foreground">Co-teacher</Badge>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {isOwner && liveInvites.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="tc-pending-invites">
          <h3 id="tc-pending-invites" className="text-xs font-medium text-tc-muted-foreground">Waiting to accept</h3>
          <ul className="flex flex-col gap-1">
            {liveInvites.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-1">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed text-tc-muted-foreground">
                  <Mail className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm">{i.email}</div>
                  <div className="text-xs text-tc-muted-foreground">Invite link works for {daysLeft(i.expiresAt)} more {daysLeft(i.expiresAt) === 1 ? "day" : "days"}</div>
                </div>
                <CopyButton value={inviteLink(origin, i.id)} label={`Copy invite link for ${i.email}`} />
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Revoke invite for ${i.email}`}
                  title="Revoke invite"
                  onClick={() =>
                    void run(async () => {
                      await deleteInvite(i.id);
                      if (justSent?.id === i.id) setJustSent(null);
                      await load();
                    }, "Couldn't revoke the invite.")
                  }
                >
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isOwner && justSent && (
        <ShareInvite classroom={classroom} email={justSent.email} link={inviteLink(origin, justSent.id)} />
      )}

      {isOwner && (
        <>
          <Separator />
          {seatsLeft > 0 ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const addr = email.trim();
                if (!addr) return;
                setSending(true);
                await run(async () => {
                  const id = await inviteCoTeacher(classroom.id, addr);
                  setJustSent({ id, email: addr.toLowerCase() });
                  setEmail("");
                  await load();
                }, "Couldn't send the invite.");
                setSending(false);
              }}
            >
              <Label htmlFor="tc-coteacher-email">Invite a co-teacher</Label>
              <div className="flex gap-2">
                <Input
                  id="tc-coteacher-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="colleague@school.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button type="submit" disabled={sending || !email.trim()}>
                  <Send /> {sending ? "Creating…" : "Invite"}
                </Button>
              </div>
              <p className="text-xs text-tc-muted-foreground">
                Use the Google account they teach with. {seatsLeft} of {MAX_CO_TEACHERS} seats left.
              </p>
            </form>
          ) : (
            <p className="text-sm text-tc-muted-foreground">
              All {MAX_CO_TEACHERS} co-teacher seats are taken. Remove a co-teacher or revoke an invite to add someone else.
            </p>
          )}
        </>
      )}

      {!isOwner && (
        <>
          <Separator />
          {confirming === userId ? (
            <div className="flex flex-col gap-2 rounded-md border border-tc-destructive/40 p-3 text-sm">
              <p>Leave “{classroom.name}”? You stop seeing its students. {classroom.ownerName} can invite you again.</p>
              <div className="flex gap-2 self-end">
                <Button size="sm" variant="outline" onClick={() => setConfirming(null)}>Stay</Button>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() =>
                    void run(async () => {
                      await removeCoTeacher(classroom.id, userId);
                      onLeft();
                    }, "Couldn't leave the class.")
                  }
                >
                  Leave class
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="outline" className="self-start text-tc-destructive hover:text-tc-destructive" onClick={() => setConfirming(userId)}>
              <LogOut /> Leave this class
            </Button>
          )}
        </>
      )}

      {error && <p className="text-sm text-tc-destructive">{error}</p>}
    </Dialog>
  );
}

/** Right after an invite is created: the link plus the quickest ways to send it. */
function ShareInvite({ classroom, email, link }: { classroom: Classroom; email: string; link: string }) {
  const [canShare] = useState(() => typeof navigator !== "undefined" && typeof navigator.share === "function");
  const message = `I've added you as a co-teacher for “${classroom.name}” on SIGNAL. Sign in with ${email} to accept: ${link}`;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-tc-good/40 bg-tc-good/5 p-3">
      <div className="text-sm">
        <span className="font-medium">Invite ready for {email}.</span>{" "}
        <span className="text-tc-muted-foreground">SIGNAL doesn&apos;t email it — send them this link. It only works when they sign in with that address.</span>
      </div>
      <div className="flex gap-2">
        <Input readOnly value={link} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} className="text-xs" />
        <CopyButton value={link} label="Copy invite link" />
      </div>
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <Button
            size="sm"
            onClick={() => void navigator.share({ title: "SIGNAL co-teacher invite", text: message }).catch(() => {})}
          >
            <Share2 /> Share…
          </Button>
        )}
        <a
          className="inline-flex h-8 items-center gap-2 rounded-md border border-tc-input bg-tc-background px-3 text-xs font-medium hover:bg-tc-accent [&_svg]:size-4"
          href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`Co-teach ${classroom.name} on SIGNAL`)}&body=${encodeURIComponent(message)}`}
        >
          <Mail /> Email it
        </a>
      </div>
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="icon-sm"
      variant="outline"
      aria-label={label}
      title={label}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <Check /> : <Copy />}
    </Button>
  );
}
