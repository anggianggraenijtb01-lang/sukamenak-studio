/**
 * Nothing to set up here on purpose.
 *
 * This hook used to empty the end-to-end storage folder. Playwright starts `webServer` BEFORE globalSetup,
 * and that command runs `e2e:db` (drop, migrate, seed). The seed copies the preview and gallery images into
 * the storage folder, so emptying it here deleted them right after the copy: every `/files/seed/...` answered
 * 404 for the whole run while the flows still passed.
 *
 * The cleanup now happens inside `backend/src/tools/e2eDb.ts`, before the seed runs.
 */
export default function globalSetup(): void {
  // intentionally empty
}
