// The court year's answer check: which checks on a model answer are strict, and which run at all.
// Spec: docs/superpowers/specs/2026-11-16-court-year-world-repairs-design.md.
//
// The module loads under bare node, so these tests call it. gameplay.js cannot be loaded here; one guard reads
// its source to see that it asks the module.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { answerChecks, isCourtCampaign } from "./courtYearAnswerCheck.js";

test("a world with a character system is a court campaign", () => {
  assert.equal(isCourtCampaign({ characterSystem: { characters: {} } }), true);
  assert.equal(isCourtCampaign({ characterSystem: null }), false);
  assert.equal(isCourtCampaign({}), false);
  assert.equal(isCourtCampaign(null), false);
  assert.equal(isCourtCampaign(undefined), false);
});

test("while a retry remains, every check is strict and the capture guard is on, court or not", () => {
  for (const hasCourt of [true, false]) {
    assert.deepEqual(answerChecks({ hasCourt, finalAttempt: false }), {
      strictDates: true,
      strictTransfers: true,
      captureGuard: true,
      strictLedger: true,
      strictStorylines: true,
    });
  }
});

test("the last answer without a court is repaired in place and keeps the capture guard", () => {
  assert.deepEqual(answerChecks({ hasCourt: false, finalAttempt: true }), {
    strictDates: false,
    strictTransfers: false,
    captureGuard: true,
    strictLedger: false,
    strictStorylines: false,
  });
});

test("the last answer of a court year keeps the court's date rule and drops the capture completion", () => {
  assert.deepEqual(answerChecks({ hasCourt: true, finalAttempt: true }), {
    strictDates: true,
    strictTransfers: false,
    captureGuard: false,
    strictLedger: false,
    strictStorylines: false,
  });
});

test("missing or truthy inputs are read as booleans", () => {
  assert.deepEqual(answerChecks({}), answerChecks({ hasCourt: false, finalAttempt: false }));
  assert.deepEqual(answerChecks(), answerChecks({ hasCourt: false, finalAttempt: false }));
  assert.deepEqual(answerChecks({ hasCourt: { characters: {} }, finalAttempt: 1 }), answerChecks({ hasCourt: true, finalAttempt: true }));
});

test("gameplay.js asks the module for the policy of each answer", () => {
  const gameplay = fs.readFileSync(new URL("./gameplay.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.match(gameplay, /import \{[^}]*\banswerChecks\b[^}]*\} from "\.\/courtYearAnswerCheck\.js";/);
  assert.match(gameplay, /import \{[^}]*\bisCourtCampaign\b[^}]*\} from "\.\/courtYearAnswerCheck\.js";/);
  assert.match(gameplay, /answerChecks\(\{ hasCourt: isCourtCampaign\(bundle\.world\), finalAttempt \}\)/);
});
