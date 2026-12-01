// Russian type keeps a one- or two-letter word (в, с, на, не, и…) on the line of the word after it. Copy in
// content/site.ts stays plain; components pass it through here before it reaches the page.

const NO_BREAK = String.fromCodePoint(0xa0);
// The lookbehind consumes nothing, so a chain like «и в работе» binds in one pass.
const SHORT_WORD = /(?<=^|[\s ])(?<word>[а-яё]{1,2}) +/giu;

/** Binds every one- or two-letter word to the next with a no-break space. */
export const nbsp = (text: string) =>
  text.replace(SHORT_WORD, `$<word>${NO_BREAK}`);
