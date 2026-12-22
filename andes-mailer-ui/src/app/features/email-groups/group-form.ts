import { HttpErrorResponse } from '@angular/common/http';
import { ContactGroupMember } from '@core/api/contact-group.model';
import { ProblemDetails } from '@core/api/problem-details.model';

/** Mirrors the API's limits (`ContactGroupLimits`). */
export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 500;
export const MEMBERS_MAX = 500;
const ADDRESS_MAX = 256;

// Catches typing mistakes only; the API decides what a valid address is.
const ATOMS = String.raw`[^\s@.<>()[\]",:;\\]+(\.[^\s@.<>()[\]",:;\\]+)*`;
const ADDRESS = new RegExp(`^${ATOMS}@${ATOMS}$`);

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
  const seen = new Set(current.map((member) => member.address));
  const members = [...current];
  const invalid: string[] = [];
  const overflow: string[] = [];
  let duplicates = 0;

  for (const entry of text.split(/[,;\r\n]+/)) {
    const typed = entry.trim();
    const address = typed.toLowerCase();

    if (!typed) {
      continue;
    }

    if (address.length > ADDRESS_MAX || !ADDRESS.test(address)) {
      invalid.push(typed);
    } else if (seen.has(address)) {
      duplicates++;
    } else if (members.length === MEMBERS_MAX) {
      overflow.push(typed);
    } else {
      seen.add(address);
      members.push({ address, displayName, userId: null });
    }
  }

  const messages: string[] = [];

  if (invalid.length > 0) {
    messages.push(`Check these addresses: ${invalid.join(', ')}.`);
  }

  if (duplicates > 0) {
    messages.push(`Skipped ${duplicates} duplicate${duplicates === 1 ? '' : 's'}.`);
  }

  if (overflow.length > 0) {
    messages.push(
      `Groups hold up to ${MEMBERS_MAX} people. ${overflow.length} could not be added.`,
    );
  }

  return { members, rejected: [...invalid, ...overflow], message: messages.join(' ') };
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
