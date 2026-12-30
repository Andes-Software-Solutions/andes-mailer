import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { EmailSuggestion } from '@shared/email-autocomplete/email-autocomplete';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';
import { ContactGroup, ContactGroupSummary } from './contact-group.model';
import { DirectoryApi } from './directory-api';
import { Paginated } from './paginated.model';

const GROUP_LIMIT = 5;

/** Who an email can be addressed to: people in the directory and the team's email groups. */
@Service()
export class RecipientSuggestions {
  private readonly _http = inject(HttpClient);
  private readonly _directory = inject(DirectoryApi);

  /** Groups first. One source failing still shows the other's matches; it fails only with nothing to show. */
  suggest(teamId: string, query: string): Observable<readonly EmailSuggestion[]> {
    const groups = this._http
      .get<Paginated<ContactGroupSummary>>(`/api/teams/${teamId}/contact-groups`, {
        params: { search: query, pageSize: GROUP_LIMIT },
      })
      .pipe(
        map(({ items }) =>
          items.map(({ id, name, memberCount }) => ({
            email: '',
            label: name,
            group: { id, memberCount },
          })),
        ),
        catchError(() => of([])),
      );
    const people = this._directory.suggestEmails(query).pipe(
      map((found) => ({ found, error: null as unknown })),
      catchError((error: unknown) => of({ found: [] as readonly EmailSuggestion[], error })),
    );

    return forkJoin({ groups, people }).pipe(
      map((result) => {
        if (result.people.error !== null && result.groups.length === 0) {
          throw result.people.error;
        }

        return [...result.groups, ...result.people.found];
      }),
    );
  }

  /** The addresses a group holds now. They are copied, so later changes to the group don't follow. */
  groupAddresses(teamId: string, groupId: string): Observable<readonly string[]> {
    return this._http
      .get<ContactGroup>(`/api/teams/${teamId}/contact-groups/${groupId}`)
      .pipe(map(({ members }) => members.map(({ address }) => address)));
  }
}
