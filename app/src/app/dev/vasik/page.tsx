"use client";

import { Suspense, useState } from "react";
import { notFound, useSearchParams } from "next/navigation";
import { DebugDuelBoss, type DuelResult } from "@/components/boss/duel/DebugDuelBoss";
import { LanguageProvider } from "@/components/game/LanguageContext";
import type { LanguageId } from "@/types/game";

// Development-only: /dev/vasik?lang=python[&study=1] → the Act IV debugging duel without
// game state or sign-in. The result is shown when the twist finishes.

function Preview() {
  const params = useSearchParams();
  const language = (params.get("lang") as LanguageId | null) ?? "go";
  const compact = params.get("compact") === "1";
  const study = params.get("study") === "1";
  const [result, setResult] = useState<DuelResult | null>(null);
  const [run, setRun] = useState(0);
  if (result) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 p-8 text-[var(--color-foreground)]">
        <pre className="text-[13px]" data-testid="vasik-result">{JSON.stringify(result, null, 2)}</pre>
        <button type="button" className="border border-[var(--color-dim)] px-4 py-2 text-[11px] tracking-[3px] bg-transparent" onClick={() => { setResult(null); setRun((n) => n + 1); }}>
          AGAIN
        </button>
      </div>
    );
  }
  return (
    <LanguageProvider language={language}>
      <DebugDuelBoss key={run} language={language} compact={compact} study={study} soundEnabled={false} loopsEnabled={false} vimEnabled={false} onFinish={setResult} />
    </LanguageProvider>
  );
}

export default function VasikPreview() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense>
      <Preview />
    </Suspense>
  );
}
