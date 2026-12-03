-- Foto ke Gambar is no longer offered by the studio: every image comes from the template's slots and the free
-- remarks text. A template whose mode was 'i2i' would reject a t2i request (`template.mode !== mode` -> 400), so
-- those rows become 'both' — the server keeps accepting both paths, the studio only ever sends 't2i'.
UPDATE templates SET mode = 'both', updated_at = now() WHERE mode = 'i2i';
