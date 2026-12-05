// CCIS "Start here" cards (plan row U4.1b). Prototype. Synthetic data only. Not for clinical use. Wording is `draft-unreviewed` (U2.2, U2.6).
// Same three cards as the other apps; only the summary, the link and the tour differ. The tour for the first card is U4.7 ('read-result'); the other two tours are not written for CCIS, so those cards say so.
export const START_HERE = Object.freeze({
  cards: [
    { id: 'clinician', title: 'I record and read cases', summary: 'Cases are recorded in the EMR Enhancer. Here you read what came back for a case: what is recorded, what is missing and what was not enabled.', section: 'clinician', tour: 'read-result' },
    { id: 'builder', title: 'I build pathways and rules', summary: 'Pathways and rules are written in the Studio. Here you check how a pathway fits a case before you run it.', section: 'compat', tour: 'builder-pathway' },
    { id: 'reviewer', title: 'I review and publish', summary: 'Load a shared library to see what it holds, then run an analysis and keep the result.', section: 'market', tour: 'reviewer-package' },
  ],
});
