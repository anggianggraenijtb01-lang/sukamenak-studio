import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, X } from 'lucide-react';
import { listLibraryReferences, listMyReferences, uploadReference } from '../../api/creator';
import { fileUrl } from '../../api/client';
import { getErrorMessage } from '../../api/errors';
import { queryKeys } from '../../api/queryKeys';
import type { LibraryReference, Reference, ReferenceRole } from '../../api/types';

type DesignRole = Extract<ReferenceRole, 'font' | 'color' | 'lighting' | 'background' | 'style'>;
type SelectedReference = Reference | LibraryReference;
export type DesignSelections = Partial<Record<DesignRole, SelectedReference>>;

const roles: Array<{ role: DesignRole; label: string; help: string }> = [
  { role: 'style', label: 'Gaya desain', help: 'Acuan suasana dan komposisi umum.' },
  { role: 'color', label: 'Warna', help: 'Palet utama dan warna aksen.' },
  { role: 'lighting', label: 'Pencahayaan', help: 'Arah, kelembutan, dan nuansa cahaya.' },
  { role: 'background', label: 'Latar', help: 'Lingkungan atau tekstur di belakang subjek.' },
  { role: 'font', label: 'Tipografi', help: 'Acuan gaya huruf pada gambar; teks poster tetap mengikuti template.' },
];

interface Props {
  selected: DesignSelections;
  onChange: (next: DesignSelections) => void;
  disabled: boolean;
}

export const DesignReferences: React.FC<Props> = ({ selected, onChange, disabled }) => {
  const queryClient = useQueryClient();
  const [uploadingRole, setUploadingRole] = useState<DesignRole | null>(null);
  const [error, setError] = useState('');
  const mine = useQuery({ queryKey: queryKeys.references.mine({ page: 1, limit: 50 }), queryFn: ({ signal }) => listMyReferences({ page: 1, limit: 50 }, signal), staleTime: 60_000 });
  const library = useQuery({ queryKey: queryKeys.references.library(), queryFn: ({ signal }) => listLibraryReferences(undefined, signal), staleTime: 5 * 60_000 });
  const count = Object.values(selected).filter(Boolean).length;

  const choose = (role: DesignRole, reference: SelectedReference | null) => {
    if (reference && !selected[role] && count >= 4) {
      setError('Maksimal 4 referensi untuk satu gambar. Lepas satu referensi dahulu.');
      return;
    }
    setError('');
    const next = { ...selected };
    if (reference) next[role] = reference;
    else delete next[role];
    onChange(next);
  };

  const upload = async (role: DesignRole, file?: File) => {
    if (!file) return;
    if (!selected[role] && count >= 4) {
      setError('Maksimal 4 referensi untuk satu gambar. Lepas satu referensi dahulu.');
      return;
    }
    setUploadingRole(role);
    setError('');
    try {
      const reference = await uploadReference({ file, role, label: file.name });
      choose(role, reference);
      void queryClient.invalidateQueries({ queryKey: queryKeys.references.all });
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      setUploadingRole(null);
    }
  };

  const renderRole = ({ role, label, help }: typeof roles[number]) => {
    const current = selected[role];
        const options = [
          ...(library.data ?? []).filter((item) => item.role === role).map((item) => ({ item, group: 'Pustaka desain' })),
          ...(mine.data?.items ?? []).filter((item) => item.role === role).map((item) => ({ item, group: 'Unggahan saya' })),
        ];
    return <div className="studio-reference-row" key={role}>
          <div className="studio-reference-copy"><strong>{label}</strong><span>{help}</span></div>
          {current && <div className="studio-selected-reference"><img src={fileUrl(current.url)} alt="" /><span title={current.label ?? label}>{current.label || label}</span><button type="button" onClick={() => choose(role, null)} disabled={disabled || !!uploadingRole} aria-label={`Lepas referensi ${label}`}><X size={16} /></button></div>}
          <div className="studio-reference-actions">
            <select aria-label={`Pilih referensi ${label} dari pustaka atau unggahan saya`} value={current?.id ?? ''} disabled={disabled || !!uploadingRole || (count >= 4 && !current)} onChange={(event) => choose(role, options.find(({ item }) => item.id === event.target.value)?.item ?? null)}>
              <option value="">{mine.isLoading || library.isLoading ? 'Memuat referensi...' : options.length ? 'Pilih referensi tersimpan' : 'Belum ada referensi tersimpan'}</option>
              {options.map(({ item, group }) => <option key={item.id} value={item.id}>{group} · {item.label || label}</option>)}
            </select>
            <label className={`studio-upload-action ${disabled || !!uploadingRole ? 'is-disabled' : ''}`}><ImagePlus size={16} aria-hidden="true" /><span>{uploadingRole === role ? 'Mengunggah...' : 'Unggah gambar'}</span><input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Unggah referensi ${label}`} disabled={disabled || !!uploadingRole || (count >= 4 && !current)} onChange={(event) => { void upload(role, event.target.files?.[0]); event.target.value = ''; }} /></label>
          </div>
        </div>;
  };

  return <section className="studio-reference-panel" aria-labelledby="studio-references-title">
    <div className="studio-step-heading"><span aria-hidden="true">2</span><div><h2 id="studio-references-title">Referensi gambar</h2><p>Pilih bagian desain yang ingin dijadikan acuan. Semua referensi bersifat opsional.</p></div></div>
    <div className="studio-reference-list">
      {roles.slice(0, 3).map(renderRole)}
      <details className="studio-extra-references">
        <summary>Acuan tambahan: latar dan tipografi</summary>
        <div>{roles.slice(3).map(renderRole)}</div>
      </details>
    </div>
    <p className="studio-reference-count">{count} dari maksimal 4 referensi dipilih</p>
    {(mine.isError || library.isError) && <p role="status" className="studio-reference-error">Sebagian referensi tersimpan tidak dapat dimuat. Anda masih bisa mengunggah gambar baru.</p>}
    {error && <p role="alert" className="studio-reference-error">{error}</p>}
  </section>;
};
