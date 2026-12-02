import { TeacherConsole } from "@/components/teacher/TeacherConsole";
import { pageMetadata } from "@/lib/site";

export const metadata = {
  ...pageMetadata({
    title: "You're invited to co-teach — SIGNAL for Teachers",
    description: "A colleague shared a SIGNAL class with you. Sign in with Google to accept and follow your students' progress together.",
    path: "/teach",
  }),
  // Invite links are personal; keep them out of search results.
  robots: { index: false },
};

export default async function CoTeacherInvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeacherConsole inviteId={id} />;
}
