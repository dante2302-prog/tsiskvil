import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Circle, ClipboardList, LockKeyhole, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLanguage } from '@/contexts/LanguageContext';
import { useOnboardingGuide } from '@/contexts/OnboardingGuideContext';
import { guideCopy, guidePhases, guideSteps } from '@/lib/onboardingGuide';

export function OnboardingGuideLauncher() {
  const guide = useOnboardingGuide();
  const { language } = useLanguage();
  const copy = guideCopy[language];
  const [open, setOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  if (!guide.available) return null;
  const { progress } = guide;
  const processed = progress.completed.length + progress.skipped.length;
  return <>
    <Sheet open={open} onOpenChange={setOpen}>
      <Tooltip><TooltipTrigger asChild><SheetTrigger asChild>
        <Button variant="outline" size="sm" aria-label={copy.launcher} className={`shrink-0 gap-2 ${progress.active ? 'ring-2 ring-primary/50 motion-safe:animate-pulse' : ''}`}>
          <ClipboardList className="h-4 w-4" /><span className="hidden lg:inline">{copy.launcher}</span>
        </Button>
      </SheetTrigger></TooltipTrigger><TooltipContent>{copy.launcher}</TooltipContent></Tooltip>
      <SheetContent className="w-full sm:max-w-lg flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pr-12">
          <SheetTitle>{copy.title}</SheetTitle><SheetDescription>{copy.summary}</SheetDescription>
        </SheetHeader>
        <div className="px-6 space-y-3 border-b border-border pb-4">
          <div className="flex flex-wrap gap-2 items-center justify-between text-sm"><span>{processed} / 25</span><span className="text-muted-foreground">{progress.completed.length} {copy.completed} · {progress.skipped.length} {copy.skippedCount}</span></div>
          <Progress value={processed * 4} aria-label={copy.title} />
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" disabled={processed === 25 && !progress.active} onClick={() => { if (progress.active) guide.pause(); else { guide.start(); setOpen(false); } }}>
              {progress.active ? <Pause className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}{progress.active ? copy.pause : processed ? copy.resume : copy.start}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setConfirmReset(true)}><RotateCcw className="mr-2 h-4 w-4" />{copy.reset}</Button>
          </div>
          {processed === 25 && <p className="text-sm font-medium flex gap-2 items-center"><CheckCircle2 className="h-4 w-4 text-primary" />{copy.finished}</p>}
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-6">
          {guidePhases.map((phase, phaseIndex) => <section key={phaseIndex}>
            <h3 className="text-sm font-semibold mb-2 flex gap-2"><span className="text-muted-foreground">0{phaseIndex + 1}</span>{phase[language]}</h3>
            <div className="divide-y divide-border">
              {guideSteps.filter(s => s.phase === phaseIndex).map(item => {
                const done = progress.completed.includes(item.id);
                const skipped = progress.skipped.includes(item.id);
                const current = progress.currentId === item.id;
                const allowed = guide.canOpen(item);
                const status = done ? copy.done : skipped ? copy.skipped : current ? copy.current : copy.pending;
                const Icon = done ? CheckCircle2 : skipped ? SkipForward : !allowed ? LockKeyhole : Circle;
                return <Button key={item.id} variant="ghost" className={`h-auto w-full justify-start gap-3 py-3 px-2 whitespace-normal text-left ${current ? 'bg-primary/5 ring-1 ring-inset ring-primary/40' : ''}`} onClick={() => { guide.select(item); setOpen(false); }}>
                  <Icon className={`h-4 w-4 shrink-0 ${done || current ? 'text-primary' : 'text-muted-foreground'}`} />
                  <span className="min-w-0 flex-1"><span className="block text-sm leading-relaxed">{item.title[language]}</span><span className="block text-xs text-muted-foreground mt-1">{status}{!allowed ? ` · ${copy.admin}` : ''}</span></span>
                  <span className="text-xs text-muted-foreground shrink-0">{guideSteps.indexOf(item) + 1}</span>
                </Button>;
              })}
            </div>
          </section>)}
        </div>
      </SheetContent>
    </Sheet>
    <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
      <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{copy.resetTitle}</AlertDialogTitle><AlertDialogDescription>{copy.resetDescription}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{copy.cancel}</AlertDialogCancel><AlertDialogAction onClick={guide.reset}>{copy.reset}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </>;
}

export function OnboardingGuideBar() {
  const guide = useOnboardingGuide();
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const copy = guideCopy[language];
  const { currentStep: item, progress } = guide;
  if (!guide.available || !progress.active || !item) return null;
  const allowed = guide.canOpen(item);
  const atStep = pathname === item.path;
  const number = guideSteps.indexOf(item) + 1;
  return <aside aria-label={copy.title} className="shrink-0 border-t border-primary/30 bg-card/95 backdrop-blur-xl pl-3 sm:pl-6 pr-24 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
    <div className="max-w-screen-2xl mx-auto flex items-start gap-3">
      <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="shrink-0 h-8 w-8" aria-label={progress.minimized ? copy.expand : copy.minimize} onClick={guide.toggleMinimized}>{progress.minimized ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</Button></TooltipTrigger><TooltipContent>{progress.minimized ? copy.expand : copy.minimize}</TooltipContent></Tooltip>
      <span className="hidden sm:block shrink-0 rounded-md bg-primary/10 text-primary text-xs font-semibold px-2 py-2 tabular-nums">{number} / 25</span>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold break-words leading-relaxed"><span className="sm:hidden text-primary text-xs mr-2 tabular-nums">{number} / 25</span>{item.title[language]}</p>
        {!progress.minimized && <><p className="text-xs text-muted-foreground mt-1 leading-relaxed">{allowed ? item.description[language] : copy.admin}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {allowed && <Button size="sm" className="h-auto min-h-9 whitespace-normal text-left gap-2" onClick={() => atStep ? guide.advance('completed') : guide.openCurrent()}>{atStep ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <ArrowRight className="h-4 w-4 shrink-0" />}{atStep ? copy.next : copy.open}</Button>}
            <Button size="sm" variant="outline" onClick={() => guide.advance('skipped')}><SkipForward className="mr-2 h-4 w-4" />{copy.skip}</Button>
            <Button size="sm" variant="ghost" onClick={guide.pause}><Pause className="mr-2 h-4 w-4" />{copy.pause}</Button>
          </div>
        </>}
      </div>
    </div>
  </aside>;
}