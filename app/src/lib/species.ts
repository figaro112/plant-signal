import { lookup, t } from '../i18n';

// The server has a good moisture range for each of these names (GOOD_RANGES in settings.js).
const known = ['Monstera deliciosa', 'Ocimum basilicum', 'Epipremnum aureum', 'Spathiphyllum wallisii', 'Dracaena trifasciata'];

export const OTHER = 'other';

/** The common name, e.g. "Basil" */
export const speciesName = (latin: string) => lookup(`species.${latin}`) ?? latin;

export const speciesOptions = [
  ...known.map((latin) => ({ key: latin, title: speciesName(latin), note: latin })),
  { key: OTHER, title: t('species.other'), note: t('species.otherNote') },
];
