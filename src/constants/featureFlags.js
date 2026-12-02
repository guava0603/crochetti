/**
 * Central feature toggles. Flip a flag to `true` to bring a hidden feature back.
 */

/**
 * Style picker on the record print page (標準 / 春日 / 海洋 / 黃昏 / 年度回顧).
 * Hidden for now (every export uses the default style); set to `true` to re-open it.
 */
export const SHOW_RECORD_PRINT_STYLE_PICKER = false

/**
 * 編輯設定 button (top right) on the record result card page, which opens the print settings
 * (sections, extra images, completed time). Hidden for now; set to `true` to re-open it.
 */
export const SHOW_RECORD_PRINT_SETTINGS_BUTTON = false

const FLAGS = Object.freeze({
  recordPrintStylePicker: SHOW_RECORD_PRINT_STYLE_PICKER,
  recordPrintSettingsButton: SHOW_RECORD_PRINT_SETTINGS_BUTTON
})

/** @param {keyof typeof FLAGS} key */
export function isFeatureEnabled(key) {
  return Boolean(FLAGS[key])
}
