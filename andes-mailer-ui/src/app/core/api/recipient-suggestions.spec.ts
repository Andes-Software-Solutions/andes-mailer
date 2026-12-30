import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { RecipientSuggestions } from './recipient-suggestions';

const down = { status: 503, statusText: 'Unavailable' };

describe('RecipientSuggestions', () => {
  let backend: HttpTestingController;

  function suggest() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    backend = TestBed.inject(HttpTestingController);
    const result = firstValueFrom(TestBed.inject(RecipientSuggestions).suggest('team-1', 'mark'));

    return {
      result,
      groups: backend.expectOne((r) => r.url === '/api/teams/team-1/contact-groups'),
      people: backend.expectOne((r) => r.url === '/api/users/directory'),
    };
  }

  const group = { id: 'g1', name: 'Marketing', memberCount: 3 };
  const person = { email: 'mark@example.org', fullName: 'Mark Hill' };

  it('lists matching groups before people', async () => {
    const { result, groups, people } = suggest();
    expect(groups.request.params.get('search')).toBe('mark');
    groups.flush({ items: [group], page: 1, pageSize: 5, totalCount: 1 });
    people.flush([person]);

    await expect(result).resolves.toEqual([
      { email: '', label: 'Marketing', group: { id: 'g1', memberCount: 3 } },
      { email: 'mark@example.org', label: 'Mark Hill' },
    ]);
  });

  it('shows people when the group search fails', async () => {
    const { result, groups, people } = suggest();
    groups.flush(null, down);
    people.flush([person]);

    await expect(result).resolves.toHaveLength(1);
  });

  it('shows groups when the directory fails, and fails only with nothing to show', async () => {
    const first = suggest();
    first.groups.flush({ items: [group], page: 1, pageSize: 5, totalCount: 1 });
    first.people.flush(null, down);
    await expect(first.result).resolves.toHaveLength(1);

    TestBed.resetTestingModule();
    const second = suggest();
    second.groups.flush({ items: [], page: 1, pageSize: 5, totalCount: 0 });
    second.people.flush(null, down);
    await expect(second.result).rejects.toMatchObject({ status: 503 });
  });
});
