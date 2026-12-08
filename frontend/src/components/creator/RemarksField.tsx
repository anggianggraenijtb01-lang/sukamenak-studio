import React from 'react';
import { FieldError } from './StateViews';
import { MAX_REMARKS_LENGTH } from './studioLogic';

interface RemarksFieldProps {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  /** One line about what the pipeline will silently undo, from `remarksAdvice()`. */
  advice?: string | null;
  disabled?: boolean;
  /** The compactness meter goes here, right under the textarea. */
  children?: React.ReactNode;
}

/** Free "Deskripsi Visual & Petunjuk Prompt" text. Optional: a template works with zero remarks. */
export const RemarksField: React.FC<RemarksFieldProps> = ({ value, onChange, error, advice, disabled, children }) => (
  <div>
    <div className="flex items-center justify-between mb-1.5">
      <label htmlFor="studio-remarks" className="text-xs font-bold text-[#0F172A]">
        Jelaskan produk dan tampilan gambar <span className="font-medium text-slate-500">(opsional)</span>
      </label>
      <span className="text-[10px] text-slate-500 font-mono">{value.length} Karakter</span>
    </div>
    <textarea
      id="studio-remarks"
      data-field="remarks"
      rows={3}
      value={value}
      maxLength={MAX_REMARKS_LENGTH}
      disabled={disabled}
      aria-invalid={error ? true : undefined}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Contoh: kangkung segar berdaun panjang, diikat kecil dalam keranjang bambu, cahaya pagi"
      className="w-full p-3.5 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs text-[#0F172A] leading-relaxed resize-none focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] transition-all disabled:opacity-60"
    />
    <p className="mt-1 text-xs text-slate-600">Sebutkan nama objek, bentuk, warna, dan detail yang tidak boleh berubah.</p>
    <FieldError message={error} />
    {advice && (
      <p role="status" className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2 leading-relaxed">
        {advice}
      </p>
    )}
    {children}
  </div>
);
