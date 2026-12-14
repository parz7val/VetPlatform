/** Invisible sentinel prefixed by system-generated conversation messages.
 *  Uses U+2063 (INVISIBLE SEPARATOR) characters — not legal in human-typed
 *  text and stripped before display, so it cannot collide with user input. */
export const SYSTEM_MESSAGE_PREFIX = '⁣[vp-system]⁣'

export function isSystemMessage(body: string): boolean {
  return body.startsWith(SYSTEM_MESSAGE_PREFIX)
}

export function stripSystemPrefix(body: string): string {
  return body.startsWith(SYSTEM_MESSAGE_PREFIX)
    ? body.slice(SYSTEM_MESSAGE_PREFIX.length)
    : body
}
