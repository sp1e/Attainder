// The step a model year is in, in the court's words, and the time it has taken. The steps are the time skip's own
// (src/Game/AI/skipPhases.js, entered by gameplay.js as each starts); its labels are upstream's English and may carry
// details such as "part 2 of 3", so the court names the step by its key. The clock reads "m:ss", the same in either
// language.

export const YEAR_PHASES = Object.freeze({
  reading: "Läser världen",
  writing: "Skriver årets händelser",
  checking: "Granskar årets drag",
  placing: "Placerar arméer och fronter",
  applying: "Skriver in året i krönikan",
  board: "Uppdaterar projekttavlan",
  history: "Sammanfattar äldre historia",
});

/** The step's sentence, or "" for a step the court does not know. */
export const yearPhaseText = (phase) => (typeof phase === "string" && Object.hasOwn(YEAR_PHASES, phase) ? YEAR_PHASES[phase] : "");

/** Milliseconds as minutes and seconds: 72 000 → "1:12". */
export const elapsedText = (ms) => {
  const seconds = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
