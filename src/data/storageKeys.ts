// ============================================================================
// Where the demo session lives in the browser.
//
// One list, used by everything that touches the whole working copy at once:
// the backup/restore on the Paramètres screen and the reset behind the "Mode
// démo" badge. A store whose `persist` name is missing here would silently be
// left out of a backup, so add it in both places or in neither.
// ============================================================================

/** The zustand stores that hold the shop's data. */
export const DEMO_DATA_KEYS = [
  'electropro-demo-auth',
  'electropro-demo-products',
  'electropro-demo-purchases',
  'electropro-demo-sales',
  'electropro-demo-clients',
  'electropro-demo-suppliers',
  'electropro-demo-workers',
  'electropro-demo-expenses',
  'electropro-demo-settings',
  'electropro-demo-caisse',
] as const

/**
 * The chosen language. It is a display preference rather than shop data, so it
 * travels with a backup but is deliberately left alone by the demo reset.
 */
export const LANG_KEY = 'electropro-lang'

/** Everything a backup file carries. */
export const BACKUP_KEYS: string[] = [...DEMO_DATA_KEYS, LANG_KEY]
