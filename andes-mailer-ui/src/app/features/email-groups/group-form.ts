import { HttpErrorResponse } from '@angular/common/http';
import { ContactGroupMember } from '@core/api/contact-group.model';
import { ProblemDetails } from '@core/api/problem-details.model';
import { parseAddresses } from '@shared/email-addresses/parse-addresses';

/** Mirrors the API's limits (`ContactGroupLimits`). */
export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 500;
export const MEMBERS_MAX = 500;

export interface AddResult {
  readonly members: readonly ContactGroupMember[];
  /** What could not be added, as it was typed: bad addresses, and those over the limit. */
  readonly rejected: readonly string[];
  /** What was left out and why; empty when everything was added. */
  readonly message: string;
}

/** Adds the addresses in `text`, separated by commas, semicolons, or line breaks, to `current`. */
export function addAddresses(
  current: readonly ContactGroupMember[],
  text: string,
  displayName: string | null = null,
): AddResult {
  const parsed = parseAddresses(text, {
    taken: current.map((member) => member.address),
    room: MEMBERS_MAX - current.length,
    fullMessage: `Groups hold up to ${MEMBERS_MAX} people.`,
  });

  return {
    members: [
      ...current,
      ...parsed.added.map((address) => ({ address, displayName, userId: null })),
    ],
    rejected: parsed.rejected,
    message: parsed.message,
  };
}

/**
 * The API's complaints about single addresses, by address. It reports them by position in the
 * submitted list, which no longer fits once someone removes a member.
 */
export function errorsByAddress(
  error: unknown,
  submitted: readonly ContactGroupMember[],
): ReadonlyMap<string, string> {
  const problem =
    error instanceof HttpErrorResponse ? (error.error as ProblemDetails | null) : null;
  const result = new Map<string, string>();

  for (const [key, messages] of Object.entries(problem?.errors ?? {})) {
    const index = /^members\[(\d+)\]/i.exec(key)?.[1];
    const member = index === undefined ? undefined : submitted[Number(index)];

    if (member) {
      result.set(member.address, messages[0]);
    }
  }

  return result;
}
