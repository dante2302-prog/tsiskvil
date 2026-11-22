import { describe, expect, it } from 'vitest';
import { advanceGuide, canOpenGuideStep, canUseGuide, emptyGuideProgress, guideSteps, guideStorageKey, parseGuideProgress } from './onboardingGuide';
describe('onboarding guide rules', () => {
  it('contains 25 unique steps in five ordered phases', () => {
    expect(guideSteps).toHaveLength(25);
    expect(new Set(guideSteps.map(s => s.id)).size).toBe(25);
    expect([0, 1, 2, 3, 4].map(p => guideSteps.filter(s => s.phase === p).length)).toEqual([6, 3, 7, 4, 5]);
  });
  it.each(['employee', 'department_manager', null])('denies guide access for %s', role => expect(canUseGuide(role)).toBe(false));
  it.each(['admin', 'hr_manager'])('allows guide access for %s', role => expect(canUseGuide(role)).toBe(true));
  it('HR cannot open admin-only steps but can open team setup steps', () => {
    const adminStep = guideSteps.find(s => s.path === '/company-settings');
    const hrStep = guideSteps.find(s => s.path === '/branches');
    if (!adminStep || !hrStep) throw new Error('missing steps');
    expect(canOpenGuideStep('hr_manager', adminStep)).toBe(false);
    expect(canOpenGuideStep('admin', adminStep)).toBe(true);
    expect(canOpenGuideStep('hr_manager', hrStep)).toBe(true);
  });
  it('isolates progress by user', () => {
    expect(guideStorageKey('first')).toBe('talentos:onboarding-guide:v1:first');
    expect(guideStorageKey('first')).not.toBe(guideStorageKey('second'));
  });
  it('completion and skipping advance without conflating their counts', () => {
    const first = advanceGuide(emptyGuideProgress(), 'completed');
    const second = advanceGuide(first, 'skipped');
    expect(second.completed).toEqual(['company-settings']);
    expect(second.skipped).toEqual(['branches']);
    expect(second.currentId).toBe('organizational-structure');
  });
  it('finishes and pauses after all 25 steps', () => {
    let value = emptyGuideProgress();
    for (let i = 0; i < 25; i++) value = advanceGuide(value, 'completed');
    expect(value.currentId).toBeNull();
    expect(value.active).toBe(false);
    expect(value.completed).toHaveLength(25);
  });
  it('restores progress and rejects malformed, duplicated and unknown ids', () => {
    const value = advanceGuide(emptyGuideProgress(), 'completed');
    expect(parseGuideProgress(JSON.stringify(value))).toEqual(value);
    expect(parseGuideProgress('{bad')).toEqual(emptyGuideProgress());
    const dirty = parseGuideProgress(JSON.stringify({ completed: ['branches', 'branches', 'unknown'], skipped: ['branches', 'employees'], currentId: 'unknown' }));
    expect(dirty.completed).toEqual(['branches']);
    expect(dirty.skipped).toEqual(['employees']);
    expect(dirty.currentId).toBe('company-settings');
  });
});