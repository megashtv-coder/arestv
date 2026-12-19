/* Si shfaqet tasti i shkurtoreve: në Mac “⌘”, gjetiu “Ctrl+” (vetë shkurtoret pranojnë Ctrl ose Cmd) */
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export const MOD_LABEL = isMac ? '⌘' : 'Ctrl+'
