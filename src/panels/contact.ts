// Greg's address for people without a GitHub account (their choice, 2026-12-27). It is put together
// only when somebody asks for it, so robots that read the page's code do not find it whole.
const NAME = ['gregorio', 'maya']
const PLACE = ['gmail', 'com']

export const address = () => `${NAME.join('')}@${PLACE.join('.')}`

/** A mail with subject and text already filled in. Spaces as %20: mail programs show a plus sign. */
export const mailUrl = (subject: string, body: string) =>
  `mailto:${address()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
