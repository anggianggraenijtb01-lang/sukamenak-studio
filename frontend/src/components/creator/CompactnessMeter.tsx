import React from 'react';
import { Info, Loader2 } from 'lucide-react';
import type { PromptAnalysisState } from './promptAnalysis';

interface CompactnessProps {
  state: PromptAnalysisState;
}

export const CompactnessMeter: React.FC<CompactnessProps> = ({ state }) => {
  const hasText = state.view.source !== 'none';
  return <div className="prompt-advice" aria-live="polite">
    <div className="prompt-advice-heading"><Info size={17} aria-hidden="true" /><strong>Saran untuk prompt Anda</strong>{state.pending && <Loader2 size={15} className="animate-spin" aria-label="Memeriksa" />}</div>
    {!hasText ? <p>Sebutkan objek utama dengan tepat, lalu tambahkan bentuk, warna, dan latar yang diinginkan.</p> : state.view.suggestions.length > 0 ? <ul>{state.view.suggestions.map((tip, index) => <li key={index}>{tip}</li>)}</ul> : <p>Deskripsi sudah cukup jelas. Periksa kembali nama objek dan detail penting sebelum digunakan.</p>}
  </div>;
};

export const CompactnessBar: React.FC<CompactnessProps> = ({ state }) => {
  if (state.view.source === 'none') return null;
  const suggestion = state.view.suggestions[0];
  return suggestion ? <p className="prompt-advice-inline" role="status"><Info size={15} aria-hidden="true" />{suggestion}</p> : null;
};
