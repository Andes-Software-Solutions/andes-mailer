/** Mirrors the API's `AddressMaxLength`. */
const ADDRESS_MAX = 256;

// Catches typing mistakes only; the API decides what a valid address is.
const ATOMS = String.raw`[^\s@.<>()[\]",:;\\]+(\.[^\s@.<>()[\]",:;\\]+)*`;
const ADDRESS = new RegExp(`^${ATOMS}@${ATOMS}$`);

export interface AddressRules {
  /** Addresses already used, in lowercase; meeting one again counts as a duplicate. */
  readonly taken: Iterable<string>;
  /** How many more addresses fit. */
  readonly room: number;
  /** Explains the limit when some addresses did not fit, such as "Groups hold up to 500 people." */
  readonly fullMessage: string;
}

export interface ParsedAddresses {
  /** The new addresses, in lowercase and in the order they were typed. */
  readonly added: readonly string[];
  /** What could not be added, as it was typed: bad addresses, and those over the limit. */
  readonly rejected: readonly string[];
  /** What was left out and why; empty when everything was added. */
  readonly message: string;
}

/** Whether `text` has a separator, so it holds a list rather than one address. */
export function isAddressList(text: string): boolean {
  return /[,;\r\n]/.test(text.trim());
}

/** Reads the addresses in `text`, separated by commas, semicolons, or line breaks. */
export function parseAddresses(text: string, rules: AddressRules): ParsedAddresses {
  const seen = new Set(rules.taken);
  const added: string[] = [];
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
    } else if (added.length >= rules.room) {
      overflow.push(typed);
    } else {
      seen.add(address);
      added.push(address);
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
    messages.push(`${rules.fullMessage} ${overflow.length} could not be added.`);
  }

  return { added, rejected: [...invalid, ...overflow], message: messages.join(' ') };
}
