import { addAddresses, MEMBERS_MAX } from './group-form';

describe('adding group addresses', () => {
  it('keeps entry order, trims and deduplicates within a paste and against existing people', () => {
    const original = addAddresses([], 'A@example.org', 'Ada').members;
    const result = addAddresses(
      original,
      'B@outside.org, a@EXAMPLE.ORG\r\nc@example.org; b@outside.org',
    );
    expect(result.members.map((m) => m.address)).toEqual([
      'a@example.org',
      'b@outside.org',
      'c@example.org',
    ]);
    expect(result.members[0].displayName).toBe('Ada');
    expect(result.message).toContain('2 duplicates');
    expect(original.length).toBe(1);
  });

  it('flags malformed entries and preserves the valid ones', () => {
    const long = 'a'.repeat(245) + '@example.org';
    const result = addAddresses([], `Ana <a@b.com>,a@@b.com,not an email,ok@outside.org,${long}`);
    expect(result.members.map((m) => m.address)).toEqual(['ok@outside.org']);
    expect(result.rejected).toEqual(['Ana <a@b.com>', 'a@@b.com', 'not an email', long]);
    expect(result.message).toContain('Ana <a@b.com>');
    expect(result.message).toContain(long);
  });

  it('reports the overflow above 500', () => {
    const result = addAddresses(
      [],
      Array.from({ length: MEMBERS_MAX + 1 }, (_, i) => `user${i}@example.org`).join('\n'),
    );
    expect(result.members).toHaveLength(500);
    expect(result.rejected).toEqual(['user500@example.org']);
    expect(result.message).toContain('1 could not be added');
  });

  it('rejects stray punctuation and empty labels', () => {
    const result = addAddresses([], 'alice@example.org),bob@.org,joe@a..b');
    expect(result.members).toHaveLength(0);
    expect(result.message).toContain('alice@example.org)');
  });
});
