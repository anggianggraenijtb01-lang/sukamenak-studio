import React, { useState } from 'react';
import { Check, Image as ImageIcon } from 'lucide-react';
import { fileUrl } from '../../api/client';
import type { TemplateListItem } from '../../api/types';
import { categoryLabel } from './labels';

interface TemplatePickerProps {
  templates: TemplateListItem[];
  selectedSlug: string | null;
  onSelect: (slug: string) => void;
  disabled?: boolean;
}

export const TemplatePicker: React.FC<TemplatePickerProps> = ({ templates, selectedSlug, onSelect, disabled }) => {
  const [category, setCategory] = useState('all');
  const categories = [...new Set(templates.map((template) => template.category))];
  const visible = category === 'all' ? templates : templates.filter((template) => template.category === category);

  return <div className="template-picker">
    <label htmlFor="studio-template-category">Filter kategori desain</label>
    <select id="studio-template-category" value={category} onChange={(event) => setCategory(event.target.value)} disabled={disabled}>
      <option value="all">Semua kategori</option>
      {categories.map((value) => <option key={value} value={value}>{categoryLabel(value)}</option>)}
    </select>
    <div role="radiogroup" aria-label="Pilih template" className="template-picker-options">
      {visible.map((template) => {
        const active = template.slug === selectedSlug;
        return <button key={template.slug} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => onSelect(template.slug)} className={`template-picker-option ${active ? 'is-active' : ''}`}>
          <span className="template-picker-preview">{template.preview_url ? <img src={fileUrl(template.preview_url)} alt="" loading="lazy" /> : <ImageIcon size={18} aria-hidden="true" />}</span>
          <span className="template-picker-description"><strong>{template.name}</strong><small>{categoryLabel(template.category)} · {template.aspect_ratio}</small></span>
          {active && <Check size={18} aria-hidden="true" />}
        </button>;
      })}
    </div>
  </div>;
};
