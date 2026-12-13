/*! Open Historia — the court year's answer check, AGPL-3.0-or-later (see LICENSE). */
// The court year's answer check: which checks on a model answer run strict, and which run at all.
// Spec: docs/superpowers/specs/2026-11-16-court-year-world-repairs-design.md.
//
// Loads under bare node: it imports nothing, so tests call it directly (gameplay.js imports main.jsx and cannot be loaded).

// A campaign with a court is one whose world carries a character system.
export const isCourtCampaign = (world) => Boolean(world?.characterSystem);

// Which checks run strict on one answer of a jump segment.
//   hasCourt      the campaign has a court (isCourtCampaign)
//   finalAttempt  no retry remains (runJsonTask passes it to validatePayload)
// Every check is strict while a retry remains, so the model is told the exact error. The last answer is repaired
// in place, because a finished generation must never lose over a name; a court year has no canned fallback, so a
// refused last answer costs the whole year. Two rules stay as the court had them: the year's dates are strict
// even on the last answer, and the completion of a narrated capture is switched off there, since no court year
// has been measured with it on.
export const answerChecks = ({ hasCourt = false, finalAttempt = false } = {}) => {
  const court = Boolean(hasCourt);
  const last = Boolean(finalAttempt);
  return {
    strictDates: court || !last,
    strictTransfers: !last,
    captureGuard: !(last && court),
    strictLedger: !last,
    strictStorylines: !last,
  };
};
