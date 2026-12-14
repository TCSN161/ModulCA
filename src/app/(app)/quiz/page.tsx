"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import type { Locale } from "@/i18n/config";
import { useMoney } from "@/i18n/useMoney";
import { AuthNav } from "@/features/auth/components/AuthNav";
import { useQuizStore } from "@/features/quiz/store";
import { SECTIONS, TOTAL_QUESTIONS, type QuizQuestion } from "@/features/quiz/questions";
import { computeProfile, type Answers, type ComputedProfile } from "@/features/quiz/profile";
import { LAYOUT_NAMES, MATERIAL_NAMES, QUIZ_UI as T, STYLE_NAMES, fill, nameIn } from "@/features/quiz/i18n";
import { ProfilePdfButton } from "@/features/quiz/components/ProfilePdfButton";

function ProgressBar({ current, total }: { current: number; total: number }) {
  const pct = Math.round((current / total) * 100);
  return (
    <div className="w-full bg-gray-200 rounded-full h-2">
      <div
        className="bg-brand-teal-800 h-2 rounded-full transition-all duration-300"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function QuestionCard({
  question,
  answer,
  onAnswer,
}: {
  question: QuizQuestion;
  answer: string | undefined;
  onAnswer: (value: string) => void;
}) {
  const lang = useLocale() as Locale;
  const hasImages = question.options.some((o) => o.image);

  return (
    <div className="mx-auto max-w-xl">
      <h3 className="mb-6 text-lg font-semibold text-gray-900">{question.text[lang]}</h3>
      <div className={hasImages ? "grid grid-cols-2 sm:grid-cols-3 gap-3" : "space-y-3"}>
        {question.options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onAnswer(opt.value)}
            className={hasImages
              ? `rounded-xl border-2 overflow-hidden text-left transition-all ${
                  answer === opt.value
                    ? "border-brand-teal-800 ring-2 ring-brand-teal-200"
                    : "border-gray-200 hover:border-gray-300"
                }`
              : `w-full rounded-xl border-2 p-4 text-left text-sm transition-all ${
                  answer === opt.value
                    ? "border-brand-teal-800 bg-brand-teal-50 text-brand-teal-900 font-medium"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                }`
            }
          >
            {opt.image ? (
              <>
                <div className="aspect-[4/3] w-full bg-gray-100 overflow-hidden relative">
                  <Image
                    src={opt.image}
                    alt={opt.label[lang]}
                    fill
                    sizes="(max-width: 640px) 50vw, 25vw"
                    className="object-cover"
                    loading="lazy"
                  />
                </div>
                <div className={`p-2.5 text-xs leading-snug ${
                  answer === opt.value ? "font-medium text-brand-teal-900 bg-brand-teal-50" : "text-gray-600"
                }`}>
                  {opt.label[lang]}
                </div>
              </>
            ) : (
              opt.label[lang]
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProfileResult({ profile, onStartDesign, onRetake }: { profile: ComputedProfile; onStartDesign: () => void; onRetake: () => void }) {
  const lang = useLocale() as Locale;
  const { num } = useMoney();
  const styleLabel = nameIn(STYLE_NAMES, profile.primaryStyle, lang);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8 text-center">
        <div className="mb-3 text-5xl">🏡</div>
        <h2 className="text-2xl font-bold text-gray-900">{T.resultTitle[lang]}</h2>
        <p className="mt-2 text-sm text-gray-500">{fill(T.basedOn[lang], TOTAL_QUESTIONS)}</p>
      </div>

      {/* Primary Style */}
      <div className="mb-6 rounded-2xl bg-brand-teal-800 p-6 text-white">
        <div className="text-xs font-medium uppercase tracking-wide text-brand-teal-200">{T.primaryStyle[lang]}</div>
        <div className="mt-1 text-2xl font-bold">{styleLabel}</div>
        {profile.secondaryStyles.length > 0 && (
          <div className="mt-2 text-sm text-brand-teal-200">
            {T.influences[lang]} {profile.secondaryStyles.map((s) => nameIn(STYLE_NAMES, s, lang)).join(" & ")}
          </div>
        )}
      </div>

      {/* Key Metrics */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: T.modules[lang], value: `${profile.totalModules}`, sub: `${num(profile.grossArea)} m² ${T.gross[lang]}` },
          { label: T.layout[lang], value: nameIn(LAYOUT_NAMES, profile.layout, lang), sub: `~${num(profile.usableArea)} m² ${T.usable[lang]}` },
          { label: T.sustainability[lang], value: `${profile.sustainability}/5`, sub: profile.sustainability >= 4 ? T.passive[lang] : T.standardPlus[lang] },
          { label: T.nature[lang], value: `${profile.biophilic}/5`, sub: profile.biophilic >= 4 ? T.immersed[lang] : T.balanced[lang] },
        ].map((m) => (
          <div key={m.label} className="rounded-xl border border-gray-200 bg-white p-4 text-center">
            <div className="text-xs text-gray-500">{m.label}</div>
            <div className="mt-1 text-lg font-bold text-gray-900">{m.value}</div>
            <div className="text-[11px] text-gray-400">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* Material Palette */}
      <div className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
        <h4 className="mb-3 text-sm font-bold text-gray-700">{T.materials[lang]}</h4>
        <div className="flex flex-wrap gap-2">
          {profile.materials.map((mat) => (
            <span key={mat} className="rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-700">
              {nameIn(MATERIAL_NAMES, mat, lang)}
            </span>
          ))}
        </div>
      </div>

      {/* Style Breakdown */}
      <div className="mb-6 rounded-xl border border-gray-200 bg-white p-5">
        <h4 className="mb-3 text-sm font-bold text-gray-700">{T.affinity[lang]}</h4>
        <div className="space-y-2">
          {profile.styleScores.map((s) => {
            const max = profile.styleScores[0]?.score || 1;
            const pct = Math.round((s.score / max) * 100);
            return (
              <div key={s.id}>
                <div className="flex justify-between text-xs text-gray-600 mb-1">
                  <span>{STYLE_NAMES[s.id][lang]}</span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-gray-100">
                  <div className="h-2 rounded-full bg-brand-teal-800 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* CTA buttons */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          onClick={onStartDesign}
          className="flex-1 rounded-xl bg-brand-olive-700 py-3 text-center text-sm font-semibold text-white hover:bg-brand-olive-800 transition-colors"
        >
          {T.start[lang]}
        </button>
        <Link
          href="/library"
          className="flex-1 rounded-xl border border-gray-200 bg-white py-3 text-center text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          {fill(T.articles[lang], profile.articles.length)}
        </Link>
      </div>

      {/* Secondary actions */}
      <div className="mt-4 flex items-center justify-center gap-4">
        <ProfilePdfButton />
        <button onClick={onRetake} className="text-xs text-gray-400 hover:text-gray-600 hover:underline">
          {T.retake[lang]}
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Quiz Page                                                     */
/* ------------------------------------------------------------------ */

export default function QuizPage() {
  const lang = useLocale() as Locale;
  const router = useRouter();
  const setQuizProfile = useQuizStore((s) => s.setProfile);
  const [answers, setAnswers] = useState<Answers>({});
  const [sectionIndex, setSectionIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [completed, setCompleted] = useState(false);

  const section = SECTIONS[sectionIndex];
  const question = section?.questions[questionIndex];

  // Count answered questions
  const answeredCount = Object.keys(answers).length;

  const handleAnswer = (value: string) => {
    if (!question) return;
    const newAnswers = { ...answers, [question.id]: value };
    setAnswers(newAnswers);

    // Auto-advance after 300ms
    setTimeout(() => {
      if (questionIndex < section.questions.length - 1) {
        setQuestionIndex(questionIndex + 1);
      } else if (sectionIndex < SECTIONS.length - 1) {
        setSectionIndex(sectionIndex + 1);
        setQuestionIndex(0);
      } else {
        setCompleted(true);
      }
    }, 300);
  };

  const handleBack = () => {
    if (questionIndex > 0) {
      setQuestionIndex(questionIndex - 1);
    } else if (sectionIndex > 0) {
      const prevSection = SECTIONS[sectionIndex - 1];
      setSectionIndex(sectionIndex - 1);
      setQuestionIndex(prevSection.questions.length - 1);
    }
  };

  const profile = useMemo(() => {
    if (!completed) return null;
    const p = computeProfile(answers);
    // Persist quiz profile for design step pre-fill
    setQuizProfile({
      primaryStyle: p.primaryStyle,
      secondaryStyles: p.secondaryStyles,
      totalModules: p.totalModules,
      layout: p.layout,
      sustainability: p.sustainability,
      biophilic: p.biophilic,
      materials: p.materials,
      articles: p.articles,
      budgetLevel: p.budgetLevel,
      householdSize: p.householdSize,
      grossArea: p.grossArea,
      usableArea: p.usableArea,
      completedAt: new Date().toISOString(),
    });
    return p;
  }, [completed, answers, setQuizProfile]);

  const handleStartDesign = () => {
    router.push("/project/new");
  };

  const handleRetake = () => {
    setAnswers({});
    setSectionIndex(0);
    setQuestionIndex(0);
    setCompleted(false);
  };

  // Keyboard: left/right arrows to navigate, number keys for quick answer
  useEffect(() => {
    if (completed) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") handleBack();
      if (e.key >= "1" && e.key <= "5" && question) {
        const idx = parseInt(e.key) - 1;
        if (idx < question.options.length) handleAnswer(question.options[idx].value);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });

  return (
    <div className="min-h-screen bg-brand-bone-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-lg font-bold text-brand-charcoal">ModulCA</Link>
            <span className="hidden sm:inline-block text-xs text-gray-400">|</span>
            <h1 className="hidden sm:inline-block text-sm font-semibold text-gray-700">{T.title[lang]}</h1>
          </div>
          <AuthNav />
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-4 py-8">
        {completed && profile ? (
          <ProfileResult profile={profile} onStartDesign={handleStartDesign} onRetake={handleRetake} />
        ) : section && question ? (
          <>
            {/* Section dots */}
            <div className="mb-4 flex justify-center gap-2">
              {SECTIONS.map((s, si) => (
                <button
                  key={s.id}
                  onClick={() => { setSectionIndex(si); setQuestionIndex(0); }}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] transition-all ${
                    si === sectionIndex
                      ? "bg-brand-teal-800 text-white font-medium"
                      : si < sectionIndex
                      ? "bg-brand-teal-100 text-brand-teal-700"
                      : "bg-gray-100 text-gray-400"
                  }`}
                  title={s.title[lang]}
                >
                  <span>{s.icon}</span>
                  <span className="hidden sm:inline">{s.title[lang]}</span>
                </button>
              ))}
            </div>

            {/* Progress */}
            <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
              <span>
                {T.question[lang]} {questionIndex + 1}/{section.questions.length}
              </span>
              <span>{answeredCount}/{TOTAL_QUESTIONS} {T.answered[lang]}</span>
            </div>
            <ProgressBar current={answeredCount} total={TOTAL_QUESTIONS} />

            {/* Section header */}
            <div className="mt-6 mb-2 text-center">
              <div className="mb-1 text-3xl">{section.icon}</div>
              <h2 className="text-lg font-bold text-gray-900">{section.title[lang]}</h2>
              <p className="text-xs text-gray-500">{section.subtitle[lang]}</p>
            </div>

            {/* Question */}
            <div className="mt-8">
              <QuestionCard
                question={question}
                answer={answers[question.id]}
                onAnswer={handleAnswer}
              />
            </div>

            {/* Navigation */}
            <div className="mt-8 flex justify-between">
              <button
                onClick={handleBack}
                disabled={sectionIndex === 0 && questionIndex === 0}
                className="rounded-lg px-4 py-2 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {T.back[lang]}
              </button>
              <button
                onClick={() => {
                  if (answeredCount >= TOTAL_QUESTIONS - 3) {
                    setCompleted(true);
                  }
                }}
                className="rounded-lg px-4 py-2 text-sm text-gray-400 hover:text-gray-600"
              >
                {T.skip[lang]}
              </button>
            </div>

            {/* Keyboard hint */}
            <p className="mt-4 text-center text-[10px] text-gray-300">
              {fill(T.keyHint[lang], question.options.length)}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
