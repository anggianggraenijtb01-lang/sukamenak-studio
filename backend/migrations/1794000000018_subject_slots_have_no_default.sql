-- A subject slot must come from the creator. The seeded defaults ("a packaged Indonesian snack product with a
-- red promotional ribbon", "an Indonesian woman in her thirties") were used whenever the field was left empty,
-- so a description of satay came back as a poster of a snack pouch under the headline "sate ayam madura".
-- Measured on production 5 Dec 2026: the two variants that differed only in the dropdowns both drew the pouch.
-- Empty now means "take the subject from the description" (`FALLBACK_VALUE` + keyword routing), not a stranger's
-- product.
UPDATE template_slots
   SET default_value = NULL,
       updated_at = now()
 WHERE blank_index IS NOT NULL
   AND key IN ('product', 'model')
   AND default_value IS NOT NULL;
