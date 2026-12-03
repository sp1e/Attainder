// While the model writes a year, the court says which step the year is in and how long it has taken.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SKIP_PHASES } from "../AI/skipPhases.js";
import { YEAR_PHASES, elapsedText, yearPhaseText } from "./yearProgress.js";

const read = (name) => fs.readFileSync(new URL(name, import.meta.url), "utf8");

test("every step of a time skip has a sentence in the court's words, with its English", () => {
  const catalog = JSON.parse(read("../../../public/lang/attainder/en.json"));
  assert.deepEqual(Object.keys(YEAR_PHASES).sort(), Object.keys(SKIP_PHASES).sort(), "one sentence per step the skip enters");
  for (const phase of Object.keys(SKIP_PHASES)) {
    const text = yearPhaseText(phase);
    assert.ok(text && /[åäö]|[A-ZÅÄÖ]/.test(text), phase);
    assert.ok(catalog[text], `English for ${text}`);
  }
  for (const unknown of ["", "folding", undefined, null]) assert.equal(yearPhaseText(unknown), "", String(unknown));
});

test("the time taken reads as minutes and seconds", () => {
  assert.equal(elapsedText(0), "0:00");
  assert.equal(elapsedText(999), "0:00");
  assert.equal(elapsedText(72_000), "1:12");
  assert.equal(elapsedText(3_725_000), "62:05");
  assert.equal(elapsedText(-5_000), "0:00");
  assert.equal(elapsedText(Number.NaN), "0:00");
});

test("the year line and the panel show the step and the time taken", () => {
  const line = read("./CourtYearLine.jsx"), panel = read("./CharactersPanel.jsx"), runtime = read("../../runtime/characterRuntime.js");
  assert.match(runtime, /export const advanceCharacterYearWithModel = async \(\{ onProgress \} = \{\}\) =>/);
  assert.match(runtime, /simulateTimelineJump\(\{ days, mode: "jump", onProgress \}\)/, "the skip's steps reach the court");
  assert.match(line, /yearPhaseText\(phase\) \|\| "Modellen arbetar med årets händelser"/);
  assert.match(line, /<YearClock className="court-year-elapsed" since=\{startedAt\} \/>/);
  assert.match(read("./YearClock.jsx"), /<time className=\{className\} aria-hidden="true">/, "the clock is not read out every second");
  assert.match(panel, /advanceCharacterYearWithModel\(\{ onProgress: showYearPhase \}\)/);
  assert.match(panel, /yearPhaseText\(yearPhase\)/);
  assert.match(panel, /<YearClock className="char-year-elapsed" since=\{yearStarted\} \/>/);
  assert.equal(panel.match(/advanceCharacterYearWithModel\(\)/g), null, "every year the panel turns names its steps");
});
