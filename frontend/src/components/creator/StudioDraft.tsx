import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { DesignSelections } from './DesignReferences';
import type { BriefTranslation } from './studioLogic';

interface StudioDraft {
  slug: string | null;
  loadedTemplateSlug: string | null;
  values: Record<string, string>;
  remarks: string;
  consent: boolean;
  designReferences: DesignSelections;
  generationId: string | null;
  submitting: boolean;
  translation: BriefTranslation | null;
  translationUnavailable: boolean;
}

const initialDraft: StudioDraft = {
  slug: null,
  loadedTemplateSlug: null,
  values: {},
  remarks: '',
  consent: false,
  designReferences: {},
  generationId: null,
  submitting: false,
  translation: null,
  translationUnavailable: false,
};

const StudioDraftContext = createContext<[StudioDraft, Dispatch<SetStateAction<StudioDraft>>] | null>(null);

/** Lives with the authenticated workspace, so route changes preserve the draft without writing it to browser storage. */
export function StudioDraftProvider({ children }: { children: ReactNode }) {
  return <StudioDraftContext.Provider value={useState(initialDraft)}>{children}</StudioDraftContext.Provider>;
}

export function useStudioDraftField<K extends keyof StudioDraft>(key: K): [StudioDraft[K], Dispatch<SetStateAction<StudioDraft[K]>>] {
  const context = useContext(StudioDraftContext);
  if (!context) throw new Error('StudioDraftProvider is required');
  const [draft, setDraft] = context;
  const setField: Dispatch<SetStateAction<StudioDraft[K]>> = (next) => {
    setDraft((current) => ({
      ...current,
      [key]: typeof next === 'function'
        ? (next as (previous: StudioDraft[K]) => StudioDraft[K])(current[key])
        : next,
    }));
  };
  return [draft[key], setField];
}
