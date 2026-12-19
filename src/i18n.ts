import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';

/**
 * Shared i18next setup for both bundles.
 *
 * The app and the extension are built separately and share no runtime state, so
 * each ends up with its own i18next instance — this is a single source for the
 * configuration, not a single instance.
 */
export default function initI18n() {
  return i18n
    .use(initReactI18next) // passes i18n down to react-i18next
    .init({
      resources: {
        en,
      },
      lng: 'en',
      fallbackLng: 'en',
      interpolation: {
        escapeValue: false, // react already safes from xss => https://www.i18next.com/translation-function/interpolation#unescape
      },
    });
}
