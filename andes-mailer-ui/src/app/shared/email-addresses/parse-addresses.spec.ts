import { isAddressList, parseAddresses } from './parse-addresses';

const rules = { taken: ['ada@example.org'], room: 2, fullMessage: 'Full.' };

describe('parseAddresses', () => {
  it('adds new addresses in lowercase and skips those already used', () => {
    const result = parseAddresses('B@example.org; ADA@example.org\nb@example.org', rules);

    expect(result.added).toEqual(['b@example.org']);
    expect(result.rejected).toEqual([]);
    expect(result.message).toBe('Skipped 2 duplicates.');
  });

  it('hands back what is malformed or over the limit', () => {
    const result = parseAddresses('nope, a@b.org, c@d.org, e@f.org', rules);

    expect(result.added).toEqual(['a@b.org', 'c@d.org']);
    expect(result.rejected).toEqual(['nope', 'e@f.org']);
    expect(result.message).toBe('Check these addresses: nope. Full. 1 could not be added.');
  });

  it('tells a list from a single address', () => {
    expect(isAddressList(' ada@example.org\n')).toBe(false);
    expect(isAddressList('ada@example.org\nb@example.org')).toBe(true);
  });
});
