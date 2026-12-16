import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { lessonBodySchema } from "@research-atlas/domain";
import {
  become,
  connect,
  expectRefused,
  inCleanTransaction,
  loadFixtures,
  type Fixtures,
} from "./helpers";

/**
 * Tests of Spanish translations (migration 0010): the optional translation in a
 * lesson body, how publishing a new English version keeps it, and the checks on
 * concept and learning path translations. Every test is rolled back.
 */

const PUBLISH =
  "select * from app.publish_lesson_version($1, $2, $3, $4, $5, $6, $7, $8::public.access_level, $9, $10::jsonb, $11)";
const INVALID = ["22023"];

const SPANISH = {
  based_on_version: 1,
  title: "  Lo básico de la DFT  ",
  summary: "Resumen.",
  objectives: ["  Explicar la DFT. "],
  assumptions: [],
  concept: "Concepto.",
  theory: "Teoría.",
  code: "Código.",
  example: "Ejemplo.",
};

let admin: pg.Client;
let f: Fixtures;

beforeAll(async () => {
  admin = await connect("admin");
  f = await loadFixtures(admin);
});

afterAll(async () => {
  await admin?.end();
});

const asAdmin = (fn: () => Promise<void>) => inCleanTransaction(admin, fn);
const validate = async (body: unknown) =>
  (
    await admin.query("select app.validate_lesson_body($1::jsonb) as body", [
      JSON.stringify(body),
    ])
  ).rows[0].body;

async function current(lessonId: string) {
  return (
    await admin.query(
      `select l.title, l.summary, l.level, l.estimated_minutes, l.widget_key, l.access, l.current_version, v.body, v.content_license
       from public.lessons l join public.lesson_versions v on v.lesson_id = l.id and v.version = l.current_version where l.id = $1`,
      [lessonId],
    )
  ).rows[0];
}

describe("lesson bodies with a translation", () => {
  it("keeps a valid Spanish translation, trimmed, and nothing else", async () => {
    const { body } = await current(f.lessons.northDft);
    const english = { ...body };
    delete english.translations;
    const result = await validate({
      ...english,
      translations: { es: { ...SPANISH, extra: "dropped" } },
    });
    expect(result.translations.es.title).toBe("Lo básico de la DFT");
    expect(result.translations.es.objectives).toEqual(["Explicar la DFT."]);
    expect(Object.keys(result.translations.es).sort()).toEqual([
      "assumptions",
      "based_on_version",
      "code",
      "concept",
      "example",
      "objectives",
      "summary",
      "theory",
      "title",
    ]);
    expect(lessonBodySchema.safeParse(result).success).toBe(true);
  });

  it("refuses other languages, a missing source version and empty sections", async () => {
    await asAdmin(async () => {
      const { body } = await current(f.lessons.northDft);
      const english = { ...body };
      delete english.translations;
      for (const translations of [
        { fr: SPANISH },
        { es: { ...SPANISH, based_on_version: undefined } },
        { es: { ...SPANISH, based_on_version: 1.5 } },
        { es: { ...SPANISH, theory: "   " } },
        { es: { ...SPANISH, objectives: "not a list" } },
        "not an object",
      ]) {
        await expectRefused(
          admin,
          "select app.validate_lesson_body($1::jsonb)",
          [JSON.stringify({ ...english, translations })],
          INVALID,
        );
      }
    });
  });

  it("accepts a body without a translation, as before", async () => {
    const { body } = await current(f.lessons.northDft);
    const english = { ...body };
    delete english.translations;
    expect((await validate(english)).translations).toBeUndefined();
  });

  it("seeds Spanish text into the demo lessons that have it, and every seeded body passes validation", async () => {
    const rows = (
      await admin.query(
        `select l.slug, v.body, app.validate_lesson_body(v.body) = v.body as valid
         from public.lessons l join public.lesson_versions v on v.lesson_id = l.id
         where l.workspace_id = $1`,
        [f.workspaces.north],
      )
    ).rows as {
      slug: string;
      body: { translations?: { es?: { based_on_version: number } } };
      valid: boolean;
    }[];
    expect(rows.every((row) => row.valid)).toBe(true);
    const translated = rows.filter((row) => row.body.translations?.es);
    expect(translated.length).toBeGreaterThanOrEqual(20);
    expect(
      translated.every(
        (row) => row.body.translations!.es!.based_on_version === 1,
      ),
    ).toBe(true);
  });
});

describe("publishing a new English version", () => {
  async function publish(lessonId: string, body: unknown, note = "Edited.") {
    const row = await current(lessonId);
    return (
      await admin.query(PUBLISH, [
        lessonId,
        row.current_version,
        row.title,
        row.summary,
        row.level,
        row.estimated_minutes,
        row.widget_key,
        row.access,
        row.content_license,
        JSON.stringify(body),
        note,
      ])
    ).rows[0];
  }

  it("carries the previous translation forward when the edit does not mention it", async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const sei = (
        await admin.query(
          "select id from public.lessons where workspace_id = $1 and slug = 'sei-basics'",
          [f.workspaces.north],
        )
      ).rows[0].id;
      const before = await current(sei);
      const edited = {
        ...before.body,
        concept: `${before.body.concept}\n\nOne more sentence.`,
      };
      delete edited.translations;
      const row = await publish(sei, edited);
      expect(row.current_version).toBe(2);
      const after = await current(sei);
      expect(after.body.concept.endsWith("One more sentence.")).toBe(true);
      // Unchanged, and still marked as a translation of version 1: the app shows it as outdated.
      expect(after.body.translations).toEqual(before.body.translations);
      expect(after.body.translations.es.based_on_version).toBe(1);
    });
  });

  it("replaces the translation when the edit supplies a new one", async () => {
    await asAdmin(async () => {
      await become(admin, f.users.northPi);
      const before = await current(f.lessons.northDft);
      const english = { ...before.body };
      delete english.translations;
      await publish(f.lessons.northDft, {
        ...english,
        translations: { es: { ...SPANISH, based_on_version: 2 } },
      });
      const after = await current(f.lessons.northDft);
      expect(after.current_version).toBe(2);
      expect(after.body.translations.es.based_on_version).toBe(2);
      expect(after.body.translations.es.title).toBe("Lo básico de la DFT");
    });
  });
});

describe("concept and path translations", () => {
  it("stores Spanish titles for the demo concepts and paths", async () => {
    const concept = (
      await admin.query(
        "select translations from public.entities where workspace_id = $1 and slug = 'solid-electrolyte-interphase'",
        [f.workspaces.north],
      )
    ).rows[0].translations;
    expect(concept.es.title).toBe("Interfase sólido-electrolito (SEI)");
    const path = (
      await admin.query(
        "select translations from public.learning_paths where workspace_id = $1 and slug = 'track-battery-interface'",
        [f.workspaces.north],
      )
    ).rows[0].translations;
    expect(path.es.title.startsWith("Ruta 1")).toBe(true);
    expect(Object.keys(path.es.notes)).toContain("sei-basics");
  });

  it("refuses malformed translations", async () => {
    await asAdmin(async () => {
      const bad = [
        { fr: { title: "Titre" } },
        { es: { title: "" } },
        { es: { title: "x".repeat(201) } },
        { es: { unknown: "field" } },
        [],
      ];
      for (const translations of bad) {
        await expectRefused(
          admin,
          "update public.entities set translations = $1::jsonb where id = $2",
          [JSON.stringify(translations), f.entities.northDft],
          ["23514"],
        );
      }
      await expectRefused(
        admin,
        "update public.learning_paths set translations = $1::jsonb where workspace_id = $2",
        [
          JSON.stringify({ es: { notes: { "Not A Slug": "x" } } }),
          f.workspaces.north,
        ],
        ["23514"],
      );
    });
  });
});
