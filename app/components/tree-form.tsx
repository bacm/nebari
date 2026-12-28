import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form } from "react-router";
import {
  AGE_KINDS,
  CONTAINERS,
  EXPOSURES,
  MATERIALS,
  type Part,
  PART_NAMES,
  POT_SHAPES,
  STAGES,
  STYLES,
  SUBSTRATES,
  type TreeFormValues,
} from "~/lib/tree";
import { type FormProps, SaveBar, useFields } from "./form";
import { choice, field, sectionTitle } from "./ui";

export function TreeForm({ title, values, errors, cancelTo, notSaved }: FormProps<TreeFormValues>) {
  const { t } = useTranslation();
  const fields = useTreeFields(values, errors);

  return (
    <Form ref={fields.form} method="post" noValidate className="max-w-2xl">
      {fields.heading(title)}
      <div className="mt-8">{fields.row("name", <input {...fields.input("name")} autoComplete="off" />)}</div>
      {PART_NAMES.map((part) => (
        <section key={part} className="mt-10">
          <h2 className={sectionTitle}>{t(`tree.parts.${part}`)}</h2>
          <div className="mt-4 space-y-5">
            <PartFields part={part} values={values} fields={fields} />
          </div>
        </section>
      ))}
      <SaveBar cancelTo={cancelTo} notSaved={notSaved} />
    </Form>
  );
}

export const useTreeFields = (
  values: FormProps<TreeFormValues>["values"],
  errors: FormProps<TreeFormValues>["errors"],
) => useFields<TreeFormValues>("tree", { values, errors, hints: ["species", "potNotes"] });

const OTHER = "other";

/** The fields of one part of the sheet, alone on the sheet or all together in the form. */
export function PartFields({
  part,
  values,
  fields: { input, row },
}: {
  part: Part;
  values?: TreeFormValues;
  fields: ReturnType<typeof useTreeFields>;
}) {
  const { t } = useTranslation();
  const [ageKind, setAgeKind] = useState<string>(values?.ageKind ?? "unknown");
  // A style typed freely stays as it was typed.
  const [targetStyle, setTargetStyle] = useState<string>(() => {
    const style = values?.targetStyle ?? "";
    return style === "" || (STYLES as readonly string[]).includes(style) ? style : OTHER;
  });

  switch (part) {
    case "species":
      return (
        <>
          {row("species", <input {...input("species")} />)}
          {row("scientificName", <input {...input("scientificName")} autoCorrect="off" spellCheck={false} />)}
          {row("cultivar", <input {...input("cultivar")} autoCorrect="off" spellCheck={false} />)}
        </>
      );
    case "origin":
      return (
        <>
          {row("acquiredOn", <input {...input("acquiredOn")} type="date" />)}
          {row("origin", <input {...input("origin")} />)}
          {row("price", <input {...input("price")} inputMode="decimal" />)}
        </>
      );
    case "age":
      return (
        <>
          <Choices legend={t("tree.fields.ageKind")}>
            {AGE_KINDS.map((kind) => (
              <Choice key={kind} label={t(`tree.ageKind.${kind}`)}>
                <input
                  type="radio"
                  name="ageKind"
                  value={kind}
                  checked={ageKind === kind}
                  onChange={() => setAgeKind(kind)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {ageKind !== "unknown" && row("age", <input {...input("age")} inputMode="numeric" />)}
        </>
      );
    case "place":
      return (
        <>
          <Choices legend={t("tree.fields.exposure")}>
            {["" as const, ...EXPOSURES].map((exposure) => (
              <Choice key={exposure} label={exposure ? t(`tree.exposure.${exposure}`) : t("tree.none")}>
                <input
                  type="radio"
                  name="exposure"
                  value={exposure}
                  defaultChecked={(values?.exposure ?? "") === exposure}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {row("location", <input {...input("location")} />)}
        </>
      );
    case "pot": {
      const single = <Code extends string>(name: "container" | "potShape" | "potMaterial", codes: readonly Code[], label: (code: Code) => string) => (
        <Choices legend={t(`tree.fields.${name}`)}>
          {["" as const, ...codes].map((code) => (
            <Choice key={code} label={code ? label(code) : t("tree.notSaid")}>
              <input
                type="radio"
                name={name}
                value={code}
                defaultChecked={(values?.[name] ?? "") === code}
                className="sr-only"
              />
            </Choice>
          ))}
        </Choices>
      );
      return (
        <>
          {single("container", CONTAINERS, (code) => t(`tree.container.${code}`))}
          <Choices legend={t("tree.fields.substrate")} hint={t("tree.hints.substrate")}>
            {SUBSTRATES.map((substrate) => (
              <Choice key={substrate} label={t(`tree.substrate.${substrate}`)}>
                <input
                  type="checkbox"
                  name="substrate"
                  value={substrate}
                  defaultChecked={values?.substrate.includes(substrate)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          <div className="grid grid-cols-3 items-end gap-3">
            {row("potLength", <input {...input("potLength")} inputMode="decimal" autoComplete="off" />)}
            {row("potWidth", <input {...input("potWidth")} inputMode="decimal" autoComplete="off" />)}
            {row("potHeight", <input {...input("potHeight")} inputMode="decimal" autoComplete="off" />)}
          </div>
          {single("potShape", POT_SHAPES, (code) => t(`tree.potShape.${code}`))}
          {single("potMaterial", MATERIALS, (code) => t(`tree.potMaterial.${code}`))}
          {row("potNotes", <input {...input("potNotes")} />)}
        </>
      );
    }
    case "training":
      return (
        <>
          <Choices legend={t("tree.fields.stages")} hint={t("tree.hints.stages")}>
            {STAGES.map((stage) => (
              <Choice key={stage} label={t(`tree.stage.${stage}`)}>
                <input
                  type="checkbox"
                  name="stages"
                  value={stage}
                  defaultChecked={values?.stages.includes(stage)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {row("currentStyle", <input {...input("currentStyle")} />)}
          <Choices legend={t("tree.fields.targetStyle")}>
            {["", ...STYLES, OTHER].map((style) => (
              <Choice
                key={style}
                label={
                  style === ""
                    ? t("tree.sheet.noStyle")
                    : style === OTHER
                      ? t("tree.otherStyle")
                      : t(`tree.style.${style as (typeof STYLES)[number]}`)
                }
              >
                <input
                  type="radio"
                  name="targetStyleChoice"
                  value={style}
                  checked={targetStyle === style}
                  onChange={() => setTargetStyle(style)}
                  className="sr-only"
                />
              </Choice>
            ))}
          </Choices>
          {targetStyle === OTHER ? (
            row("targetStyle", <input {...input("targetStyle")} />)
          ) : (
            <input type="hidden" name="targetStyle" value={targetStyle} />
          )}
        </>
      );
    case "notes":
      return row("notes", <textarea {...input("notes")} rows={5} className={`${field} py-3`} />);
  }
}

function Choices({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="font-medium">{legend}</legend>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Choice({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={choice}>
      {children}
      {label}
    </label>
  );
}
