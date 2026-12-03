-- The studio advertises 1000 characters of free description (`MAX_REMARKS_LENGTH` in the form, `remarks` in the
-- API schema) but the composer and this slot both cut at 300, so two thirds of what a creator wrote never reached
-- the image model. Measured on a real report: 821 characters in, only the first 300 kept, and the part that was
-- dropped held the camera, lighting, palette and styling. The slot now matches the form; the composer reads its
-- limit from `MAX_REMARK_LENGTH`.
UPDATE template_slots
   SET max_length = 1000
 WHERE key = 'remarks'
   AND (max_length IS NULL OR max_length < 1000);
