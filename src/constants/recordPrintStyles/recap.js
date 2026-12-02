import { definePrintStyle } from '@/constants/recordPrintStyles/definePrintStyle'

// 年度回顧 (Recap): year-in-review look. Near-black canvas with big geometric color shapes,
// heavy type, and every card a solid saturated block (lime hero, then pink / sky / orange /
// lilac stat cards, see recap.css) with ink text and no dashed frames.
export const RECAP_INK = '#0f0f14'
export const RECAP_LIME = '#d6ff3f'

export default definePrintStyle({
  id: 'recap',
  titleKey: 'recordPrint.styles.recap',
  architecture: 'recap',
  swatchColors: [RECAP_INK, RECAP_LIME, '#ff7ab8'],
  tokens: {
    domain: { bg: RECAP_INK },
    card: {
      bg: RECAP_LIME,
      border: 'transparent',
      shadow: 'none',
      innerBorder: '0 solid transparent',
      topRadius: '1.75rem',
      restRadius: '1.25rem'
    },
    chart: {
      ringTrack: 'rgba(255, 255, 255, 0.16)',
      ringLight: '#ff7ab8',
      ringDark: '#ff3d8b',
      barFill: RECAP_INK,
      barTrack: 'rgba(15, 15, 20, 0.16)'
    },
    typography: {
      // On the dark canvas.
      title: '#ffffff',
      completed: 'rgba(255, 255, 255, 0.62)',
      summary: 'rgba(255, 255, 255, 0.78)',
      summaryHighlight: RECAP_LIME,
      resultTitle: '#ffffff',
      // Inside the black badge circle.
      badgeTitle: '#ffffff',
      badgeSub: RECAP_LIME,
      // On the colored cards.
      restTitle: RECAP_INK,
      restSub: 'rgba(15, 15, 20, 0.7)',
      barLabel: RECAP_INK,
      note: RECAP_INK
    },
    badge: { circleBg: RECAP_INK }
  }
})
