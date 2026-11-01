import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useLanguage } from "@/contexts/LanguageContext";
import { toast } from "sonner";
import { GraduationCap, CheckCircle2, ArrowLeft, Award } from "lucide-react";
import { ACADEMY_MODULES, PASS_SCORE, scoreQuiz, type AcademyModule } from "@/lib/academyContent";

type Prog = { module_id: string; lessons_done: string[]; quiz_score: number | null; passed: boolean };

export default function Academy() {
  const { language } = useLanguage();
  const en = language === "en";
  const t = (ka: string, e: string) => (en ? e : ka);
  const tr = (x: { ka: string; en: string }) => (en ? x.en : x.ka);
  const [progress, setProgress] = useState<Record<string, Prog>>({});
  const [userId, setUserId] = useState<string | null>(null);
  const [open, setOpen] = useState<AcademyModule | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [quizMode, setQuizMode] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      const { data } = await supabase.from("academy_progress").select("module_id,lessons_done,quiz_score,passed").eq("user_id", user.id);
      const map: Record<string, Prog> = {};
      (data ?? []).forEach((p: any) => (map[p.module_id] = p));
      setProgress(map);
    })();
  }, []);

  const save = async (p: Prog) => {
    setProgress((s) => ({ ...s, [p.module_id]: p }));
    if (!userId) return;
    const { error } = await supabase.from("academy_progress").upsert(
      { user_id: userId, ...p, updated_at: new Date().toISOString() }, { onConflict: "user_id,module_id" });
    if (error) toast.error(t("შენახვა ვერ მოხერხდა", "Could not save"));
  };

  const cur = (id: string): Prog => progress[id] ?? { module_id: id, lessons_done: [], quiz_score: null, passed: false };
  const pct = (m: AcademyModule) => {
    const p = cur(m.id);
    return Math.round(((p.lessons_done.length + (p.passed ? 1 : 0)) / (m.lessons.length + 1)) * 100);
  };
  const passedCount = ACADEMY_MODULES.filter((m) => cur(m.id).passed).length;
  const certified = passedCount === ACADEMY_MODULES.length;

  if (open) {
    const p = cur(open.id);
    const allLessons = p.lessons_done.length >= open.lessons.length;
    return (
      <div className="space-y-4 max-w-4xl mx-auto p-4">
        <Button variant="ghost" onClick={() => { setOpen(null); setQuizMode(false); }}><ArrowLeft className="h-4 w-4 mr-2" />{t("ყველა მოდული", "All modules")}</Button>
        <div>
          <Badge variant="outline">{tr(open.audience)}</Badge>
          <h1 className="text-2xl font-bold mt-2">{tr(open.title)}</h1>
          <Progress value={pct(open)} className="mt-3" />
        </div>
        {!quizMode ? (
          <>
            {open.lessons.map((ls) => {
              const done = p.lessons_done.includes(ls.id);
              return (
                <Card key={ls.id}>
                  <CardHeader><CardTitle className="text-lg flex items-center gap-2">{done && <CheckCircle2 className="h-5 w-5 text-primary" />}{tr(ls.title)}</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-muted-foreground">{tr(ls.body)}</p>
                    <ol className="list-decimal pl-5 space-y-1 text-sm">{ls.steps.map((s, i) => <li key={i}>{tr(s)}</li>)}</ol>
                    <div className="flex flex-wrap gap-2">
                      {ls.link && <Button asChild variant="outline" size="sm"><Link to={ls.link}>{t("სცადეთ სისტემაში", "Try it in the app")}</Link></Button>}
                      <Button size="sm" disabled={done} onClick={() => save({ ...p, lessons_done: [...p.lessons_done, ls.id] })}>
                        {done ? t("გავლილია", "Completed") : t("მონიშნე გავლილად", "Mark as completed")}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            <Button disabled={!allLessons} onClick={() => { setAnswers([]); setQuizMode(true); }}>
              {allLessons ? t("ტესტის დაწყება", "Start quiz") : t("ტესტისთვის გაიარეთ ყველა გაკვეთილი", "Complete all lessons to unlock the quiz")}
            </Button>
          </>
        ) : (
          <Card>
            <CardHeader><CardTitle>{t("ტესტი", "Quiz")}</CardTitle><CardDescription>{t(`გასავლელი ზღვარი ${PASS_SCORE}%`, `Pass mark ${PASS_SCORE}%`)}</CardDescription></CardHeader>
            <CardContent className="space-y-5">
              {open.quiz.map((q, qi) => (
                <div key={qi} className="space-y-2">
                  <p className="font-medium">{qi + 1}. {tr(q.q)}</p>
                  <div className="grid gap-2">
                    {q.options.map((o, oi) => (
                      <Button key={oi} variant={answers[qi] === oi ? "default" : "outline"} className="justify-start h-auto whitespace-normal text-left"
                        onClick={() => setAnswers((a) => { const n = [...a]; n[qi] = oi; return n; })}>{tr(o)}</Button>
                    ))}
                  </div>
                </div>
              ))}
              <Button disabled={answers.filter((a) => a !== undefined).length < open.quiz.length} onClick={() => {
                const score = scoreQuiz(open.quiz, answers);
                const passed = score >= PASS_SCORE;
                save({ ...p, quiz_score: score, passed: p.passed || passed });
                if (passed) { toast.success(t(`ჩაბარებულია: ${score}%`, `Passed: ${score}%`)); setQuizMode(false); setOpen(null); }
                else toast.error(t(`${score}% — სცადეთ ხელახლა`, `${score}% — try again`));
              }}>{t("პასუხების გაგზავნა", "Submit answers")}</Button>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4">
      <div className="flex items-center gap-3">
        <GraduationCap className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold">{t("TalentOS აკადემია", "TalentOS Academy")}</h1>
          <p className="text-muted-foreground">{t("ისწავლეთ სისტემა ეტაპობრივად და მიიღეთ სერტიფიკატი", "Learn the system step by step and get certified")}</p>
        </div>
      </div>
      <Card>
        <CardContent className="pt-6 flex flex-wrap items-center gap-4">
          <Award className={`h-10 w-10 ${certified ? "text-primary" : "text-muted-foreground"}`} />
          <div className="flex-1 min-w-[200px]">
            <p className="font-semibold">{certified ? t("TalentOS სერტიფიცირებული სპეციალისტი", "TalentOS Certified Specialist") : t("სერტიფიკატამდე", "Progress to certificate")}</p>
            <Progress value={(passedCount / ACADEMY_MODULES.length) * 100} className="mt-2" />
            <p className="text-sm text-muted-foreground mt-1">{passedCount}/{ACADEMY_MODULES.length} {t("მოდული ჩაბარებულია", "modules passed")}</p>
          </div>
          {certified && <Button onClick={() => window.print()}>{t("სერტიფიკატის ბეჭდვა", "Print certificate")}</Button>}
        </CardContent>
      </Card>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ACADEMY_MODULES.map((m) => {
          const p = cur(m.id);
          return (
            <Card key={m.id} className="flex flex-col">
              <CardHeader>
                <div className="flex justify-between gap-2"><Badge variant="outline">{tr(m.audience)}</Badge>{p.passed && <Badge>{p.quiz_score}%</Badge>}</div>
                <CardTitle className="text-lg">{tr(m.title)}</CardTitle>
                <CardDescription>{tr(m.summary)}</CardDescription>
              </CardHeader>
              <CardContent className="mt-auto space-y-3">
                <Progress value={pct(m)} />
                <Button className="w-full" variant={p.passed ? "outline" : "default"} onClick={() => setOpen(m)}>
                  {p.passed ? t("გადახედვა", "Review") : pct(m) > 0 ? t("გაგრძელება", "Continue") : t("დაწყება", "Start")}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
