import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { advanceGuide, canOpenGuideStep, canUseGuide, emptyGuideProgress, guideSteps, guideStorageKey, parseGuideProgress, type GuideProgress, type GuideStep } from '@/lib/onboardingGuide';

type GuideContextValue = {
  available: boolean; progress: GuideProgress; currentStep: GuideStep | undefined;
  start: () => void; pause: () => void; reset: () => void;
  select: (step: GuideStep) => void; openCurrent: () => void;
  advance: (outcome: 'completed' | 'skipped') => void; toggleMinimized: () => void;
  canOpen: (step: GuideStep) => boolean;
};
const GuideContext = createContext<GuideContextValue | undefined>(undefined);
export function OnboardingGuideProvider({ children }: { children: ReactNode }) {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const available = !!user && canUseGuide(userRole);
  const key = user ? guideStorageKey(user.id) : null;
  const [stored, setStored] = useState<{ key: string | null; value: GuideProgress }>({ key: null, value: emptyGuideProgress() });
  const progress = available && stored.key === key ? stored.value : emptyGuideProgress();
  useEffect(() => {
    let value = emptyGuideProgress();
    if (key && available) {
      try { value = parseGuideProgress(localStorage.getItem(key)); } catch {}
    }
    setStored({ key, value });
  }, [key, available]);
  const save = (value: GuideProgress) => {
    if (!key || !available) return;
    setStored({ key, value });
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  };
  const currentStep = guideSteps.find(s => s.id === progress.currentId);
  const canOpen = (item: GuideStep) => canOpenGuideStep(userRole, item);
  const openStep = (item: GuideStep | undefined) => { if (item && canOpen(item)) navigate(item.path); };
  const start = () => {
    const next = currentStep ?? guideSteps.find(s => !progress.completed.includes(s.id) && !progress.skipped.includes(s.id));
    if (!next) return;
    save({ ...progress, active: true, currentId: next.id, minimized: false });
    openStep(next);
  };
  return <GuideContext.Provider value={{ available, progress, currentStep, canOpen,
    start, pause: () => save({ ...progress, active: false }), reset: () => save(emptyGuideProgress()),
    select: item => { save({ ...progress, currentId: item.id, active: true, minimized: false }); openStep(item); },
    openCurrent: () => openStep(currentStep),
    advance: outcome => {
      if (outcome === 'completed' && currentStep && !canOpen(currentStep)) return;
      const next = advanceGuide(progress, outcome);
      save(next);
      openStep(guideSteps.find(s => s.id === next.currentId));
    },
    toggleMinimized: () => save({ ...progress, minimized: !progress.minimized }),
  }}>{children}</GuideContext.Provider>;
}
export function useOnboardingGuide() {
  const value = useContext(GuideContext);
  if (!value) throw new Error('OnboardingGuideProvider is required');
  return value;
}