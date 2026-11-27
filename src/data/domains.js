import { Waves, Wheat, Stethoscope, GraduationCap, Coins, Handshake } from 'lucide-react'

/**
 * Charity domains. Each has its own hue, icon and Urdu name so campaigns are
 * recognisable by purpose. Hues are used only on campaign visuals, never for
 * statuses, so they can't be confused with "locked", "released", etc.
 */
export const DOMAINS = {
  flood: { id: 'flood', label: 'Flood & emergency relief', short: 'Emergency', urdu: 'سیلاب و ہنگامی امداد', Icon: Waves, hue: '#2E5E6E' },
  food: { id: 'food', label: 'Food & ration', short: 'Food', urdu: 'راشن', Icon: Wheat, hue: '#7D5F17' },
  medical: { id: 'medical', label: 'Medical', short: 'Medical', urdu: 'علاج', Icon: Stethoscope, hue: '#7A3B4A' },
  education: { id: 'education', label: 'Education', short: 'Education', urdu: 'تعلیم', Icon: GraduationCap, hue: '#3B4F73' },
  zakat: { id: 'zakat', label: 'Zakat', short: 'Zakat', urdu: 'زکوٰۃ', Icon: Coins, hue: '#4A5D3A' },
  qarz: { id: 'qarz', label: 'Qarz-e-Hasna', short: 'Qarz-e-Hasna', urdu: 'قرضِ حسنہ', Icon: Handshake, hue: '#5C4B3B', comingSoon: true },
}

export const DOMAIN_LIST = Object.values(DOMAINS)
