import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "../locales/fr.json";

export const LANGUAGE = "fr";

void i18next.use(initReactI18next).init({
  lng: LANGUAGE,
  resources: { fr: { translation: fr } },
  interpolation: { escapeValue: false },
  initAsync: false,
});

export default i18next;
