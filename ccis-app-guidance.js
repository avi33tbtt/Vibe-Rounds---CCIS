// BROWSER APP, row 4.6b: clinician guidance text. Prototype. Synthetic data only. Not for clinical use.
//
// Frozen text only. No DOM, clock, storage, network or imports. No value, band or threshold appears here.
// The wording is a DRAFT: wording.status stays 'draft-unreviewed' and wording.reviewer stays null until the
// owner changes them after review. Nothing in the code sets them.

const deepFreeze = (o) => { for (const v of Object.values(o)) if (v !== null && typeof v === 'object') deepFreeze(v); return Object.freeze(o); };

export const GUIDANCE = deepFreeze({
  wording: { status: 'draft-unreviewed', reviewer: null },
  title: 'How to read this screen',
  sections: [
    { id: 'what', heading: 'What this screen is', items: [
      'This screen reads back what is recorded for this patient and run.',
      'It is a prototype using synthetic data. It is not for clinical use.',
      'It describes the record. It is not a recommendation and not decision support.',
    ] },
    { id: 'statuses', heading: 'What each status means', items: [
      'Documented: The record holds an entry. The entry is shown as recorded.',
      'Needs data: An entry this reading depends on is not in the record.',
      'Cannot be given: The record does not allow this to be stated. It is not a result of any kind.',
      'Conflict: The record holds entries that disagree. Neither is chosen.',
      'Does not apply: The reading does not apply to this record.',
      'Setting off: This needs a local setting that is switched off. No setting is supplied by this tool.',
      'Unreadable: The screen could not read the result and shows nothing.',
    ] },
    { id: 'missing', heading: 'Missing is not the same as absent', items: [
      'A missing entry is not read as a negative finding.',
      'Not collected, not recorded and not applicable are kept apart.',
    ] },
    { id: 'limits', heading: 'What this screen does not do', items: [
      'It gives no verdict, score or grading.',
      'It does not say what to do or when.',
      'It does not replace the record or clinical judgement.',
      'A listed reason explains what is missing; it does not explain why.',
    ] },
    { id: 'use', heading: 'Before any real use', items: [
      'Real data, local settings and clinical review are needed first. None are in place in this prototype.',
    ] },
  ],
});
