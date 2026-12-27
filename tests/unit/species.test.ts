import { afterEach, expect, test, vi } from "vitest";
import { proposeSpecies } from "~/lib/species.server";

const settings = { apiKey: "sk-test", baseUrl: "https://openai.example/v1" };
const ask = () => proposeSpecies(settings, { photo: null, name: "Pin" });

const reply = (content: object[], status = "completed") =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ status, output: [{ type: "message", content }] })),
  );
const species = (list: object[]) => reply([{ type: "output_text", text: JSON.stringify({ species: list }) }]);
const pine = { commonName: " Pin sylvestre ", scientificName: "Pinus sylvestris", certainty: "possible" };

afterEach(() => vi.unstubAllGlobals());

test("AC-20: keeps three proposals at most, cleaned", async () => {
  species([pine, pine, pine, pine]);
  const proposals = await ask();
  expect(proposals).toHaveLength(3);
  expect(proposals[0]).toEqual({
    species: "Pin sylvestre",
    scientificName: "Pinus sylvestris",
    certainty: "possible",
  });
});

test("AC-20: a refusal proposes nothing", async () => {
  reply([{ type: "refusal", refusal: "No." }]);
  expect(await ask()).toEqual([]);
});

test("AC-20: an answer cut short, without certainty or in another form is not shown", async () => {
  reply([{ type: "output_text", text: '{"species":[' }], "incomplete");
  await expect(ask()).rejects.toThrow();
  species([{ ...pine, certainty: "sure" }]);
  await expect(ask()).rejects.toThrow();
});

test("AC-20: an error gives its status only", async () => {
  vi.stubGlobal("fetch", async () => new Response("Incorrect API key provided: sk-test", { status: 401 }));
  await expect(ask()).rejects.toThrow(/^OpenAI answered 401$/);
});
