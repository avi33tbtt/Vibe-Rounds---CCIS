// Which CCIS headings get a "?" (plan row U4.8b). Prototype. Synthetic data only. Not for clinical use.
// The glossary terms are named here on purpose (a lookup key, never shown as the heading). Wording comes from ccis-glossary.json (draft-unreviewed).
export const TERM_HELP = Object.freeze([
  { selector: '#market h2', term: 'market' },
  { selector: '#remote h2', term: 'market' },
  { selector: '#import h2', term: 'context envelope' },
  { selector: '#pathfilter h2', term: 'analytics package' },
  { selector: '#results h2', term: 'run record' },
]);
