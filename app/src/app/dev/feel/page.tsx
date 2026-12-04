"use client";

import { Suspense, useState } from "react";
import { notFound, useSearchParams } from "next/navigation";
import { CodeEditor } from "@/components/game/CodeEditor";
import { FeelProvider } from "@/components/game/FeelContext";
import { LanguageProvider } from "@/components/game/LanguageContext";
import { TopBar } from "@/components/game/TopBar";
import { TransmitCam } from "@/components/story/TransmitCam";
import { RewardCard } from "@/components/story/RewardCard";
import { chapter01 } from "@/data/challenges/chapter-01";
import { chapter02 } from "@/data/challenges/chapter-02";
import { chapter03 } from "@/data/challenges/chapter-03";
import { realizeChallenge } from "@/data/challenges/realizations";
import { arrangeSolution } from "@/lib/game/arrange";
import { buildConsequence, type ConsequenceScene } from "@/lib/game/consequence";
import { buildReward, type Reward } from "@/lib/game/reward";
import { starsFor } from "@/lib/game/stars";
import { isLanguageId } from "@/lib/lang/registry";
import { SOLUTIONS } from "@/lib/lang/fixtures";
import type { ChallengeStep, LanguageId } from "@/types/game";

// Development-only preview of the mobile game-feel layer (the real /play flow
// needs sign-in). Open at a phone width:
//   /dev/feel?screen=arrange&lang=go                         → Ch1's build-the-program puzzle + slide-to-transmit
//   /dev/feel?screen=chips&lang=python&step=chapter-02:loop  → a step's code chips over the symbol keys
//   /dev/feel?screen=cam&lang=rust&step=chapter-02:classify  → the transmit cam for a step (loops)
//   /dev/feel?screen=reward                                  → the reward card with stars + combo

const ACT_ONE = [chapter01, chapter02, chapter03];

function stepFor(language: LanguageId, stepId: string): ChallengeStep {
  for (const c of ACT_ONE) {
    const step = realizeChallenge(c, language).steps.find((s) => s.id === stepId);
    if (step) return step;
  }
  return realizeChallenge(chapter01, language).steps[0];
}

/** The code a player would have carried into `stepId`. */
function carried(language: LanguageId, step: ChallengeStep): string {
  const ids = ACT_ONE.flatMap((c) => c.steps.map((s) => s.id));
  const prev = ids[ids.indexOf(step.id) - 1];
  if (!prev || prev.endsWith(":location")) return "";
  if (language === "go") return 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello World")\n}';
  return SOLUTIONS[language][prev] ?? "";
}

const DEMO_REWARD: Reward = buildReward({
  stepTitle: "LOOP",
  stepIndex: 1,
  totalSteps: 4,
  base: 60,
  firstTry: true,
  speedXP: 8,
  zenXP: 10,
  timeBonusSeconds: 45,
  comboMultiplier: 1.4,
  stars: starsFor({ firstTry: true, cleanCode: false }),
});

function FeelPreview() {
  const params = useSearchParams();
  const screen = params.get("screen") ?? "arrange";
  const raw = params.get("lang") ?? "go";
  const language: LanguageId = isLanguageId(raw) ? raw : "go";
  const step = stepFor(language, params.get("step") ?? "chapter-01:scaffold");

  const [code, setCode] = useState(() => (screen === "chips" ? carried(language, step) : ""));
  const [busy, setBusy] = useState(false);
  const [scene, setScene] = useState<ConsequenceScene | null>(() =>
    screen === "cam" && step.consequence ? buildConsequence(step.consequence, step.expectedOutput ?? "Hello World") : null,
  );
  const [reward, setReward] = useState<Reward | null>(screen === "reward" ? DEMO_REWARD : null);
  const [typed, setTyped] = useState(false);
  const [combo, setCombo] = useState(screen === "reward" ? 3 : 0);
  const [camRun, setCamRun] = useState(0);

  const transmit = () => {
    setBusy(true);
    setTimeout(() => {
      setBusy(false);
      const ok = step.arrange ? code === arrangeSolution(step.arrange) : true;
      if (!ok) return;
      setCombo((c) => c + 1);
      if (step.consequence) setScene(buildConsequence(step.consequence, step.expectedOutput ?? "Hello World"));
      setReward(
        buildReward({
          stepTitle: step.title,
          stepIndex: 0,
          totalSteps: 2,
          base: step.xp.base,
          firstTry: true,
          speedXP: 0,
          zenXP: 10,
          timeBonusSeconds: 30,
          stars: starsFor({ firstTry: true, cleanCode: true }),
        }),
      );
    }, 700);
  };

  return (
    <LanguageProvider language={language}>
      <FeelProvider soundEnabled hapticsEnabled>
        <div className="flex h-dvh w-full flex-col" style={{ background: "var(--color-background)" }}>
          <TopBar compact xp={120} xpMax={300} level={2} inRush={false} busy={busy} hearts={3} combo={combo} onToggleMusic={() => {}} onToggleHaptics={() => {}} />
          <div className="shrink-0 px-3 py-2 text-[12px]" style={{ borderBottom: "1px solid var(--color-border)", color: "var(--color-foreground)" }}>
            {step.ask ?? step.brief}
          </div>
          {screen === "arrange" || screen === "chips" ? (
            <div className="min-h-0 flex-1">
              <CodeEditor
                isMobile
                code={code}
                onCodeChange={setCode}
                onSubmit={transmit}
                onTest={() => {}}
                busy={busy}
                attempts={0}
                inRush={false}
                baseXP={step.xp.base}
                rushBonus={0}
                awaitingInput={!busy}
                language={language}
                chips={step.chips}
                arrange={screen === "arrange" && !typed ? step.arrange ?? null : null}
                arrangeSeed={7}
                onArrangeExit={() => setTyped(true)}
              />
            </div>
          ) : (
            <div className="flex-1" />
          )}
        </div>
        {scene ? (
          <TransmitCam
            key={camRun}
            scene={scene}
            onDone={() => (screen === "cam" ? setCamRun((n) => n + 1) : setScene(null))}
          />
        ) : reward ? (
          <RewardCard
            key={camRun}
            reward={reward}
            soundEnabled
            onDone={() => (screen === "reward" ? setCamRun((n) => n + 1) : setReward(null))}
          />
        ) : null}
      </FeelProvider>
    </LanguageProvider>
  );
}

export default function FeelPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={null}>
      <FeelPreview />
    </Suspense>
  );
}
