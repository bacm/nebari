import { useTranslation } from "react-i18next";

export default function Home() {
  const { t } = useTranslation();
  return (
    <>
      <title>{`${t("trees.title")} · ${t("app.name")}`}</title>
      <h1 className="font-serif text-3xl">{t("trees.title")}</h1>
      <p className="mt-6 text-muted">{t("trees.empty")}</p>
    </>
  );
}
