import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, linkedSignal } from '@angular/core';
import {
  ContactGroup,
  ContactGroupSummary,
  CreateContactGroupRequest,
  UpdateContactGroupRequest,
} from '@core/api/contact-group.model';
import { Paginated } from '@core/api/paginated.model';
import { problemMessage, problemStatus } from '@core/api/problem-message';
import { SessionStore } from '@core/auth/session-store';
import { ToastStore } from '@core/feedback/toast-store';
import {
  patchState,
  signalStore,
  withComputed,
  withLinkedState,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { Observable, debounceTime, filter, firstValueFrom, pipe, tap } from 'rxjs';

/** What the group dialog shows; `null` in the store while it is closed. */
export type GroupSelection =
  { mode: 'new' } | { mode: 'view' | 'edit'; group: ContactGroupSummary };

export interface SaveFailure {
  readonly error: unknown;
  /** Someone else saved the group since it was opened, so saving again would only fail again. */
  readonly stale: boolean;
}

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * The active team's email groups: one page of the list, the group open in the dialog, and every
 * change to them. Scoped to the Email groups page; switching team starts over on the first page.
 */
export const EmailGroupsStore = signalStore(
  withState({ saving: false }),
  withComputed((_, session = inject(SessionStore)) => ({
    team: session.activeTeam,
    canManage: computed(() => session.can('ManageTeamContactGroups')),
    _url: computed(() => {
      const team = session.activeTeam();

      return team ? `/api/teams/${team.id}/contact-groups` : undefined;
    }),
  })),
  withLinkedState(({ _url }) => ({
    page: linkedSignal({ source: _url, computation: () => 1 }),
    /** The text in the search field; `_query` follows it once the person stops typing. */
    search: linkedSignal({ source: _url, computation: () => '' }),
    _query: linkedSignal({ source: _url, computation: () => '' }),
    selection: linkedSignal({ source: _url, computation: (): GroupSelection | null => null }),
  })),
  withComputed(({ _url, selection }) => ({
    // Unchanged when viewing turns into editing, so the open group is not fetched again.
    _groupUrl: computed(() => {
      const current = selection();

      return current && current.mode !== 'new' ? `${_url()}/${current.group.id}` : undefined;
    }),
  })),
  withProps(({ _url, page, _query, _groupUrl }) => ({
    _list: httpResource<Paginated<ContactGroupSummary>>(() => {
      const url = _url();
      const search = _query();

      return url
        ? { url, params: { page: page(), pageSize: PAGE_SIZE, ...(search ? { search } : {}) } }
        : undefined;
    }),
    _detail: httpResource<ContactGroup>(() => _groupUrl()),
  })),
  withComputed(({ _url, _query, _list, _detail }) => ({
    filtered: computed(() => _query().length > 0),
    loading: _list.isLoading,
    loadError: computed(() =>
      _list.error() && !_list.isLoading()
        ? problemMessage(_list.error(), "We couldn't load the groups.")
        : null,
    ),
    /** Keeps the last page while the next one loads, but never another team's. */
    result: linkedSignal<
      { url: string | undefined; loaded: Paginated<ContactGroupSummary> | undefined },
      Paginated<ContactGroupSummary> | undefined
    >({
      source: () => ({ url: _url(), loaded: _list.hasValue() ? _list.value() : undefined }),
      computation: ({ url, loaded }, previous) =>
        loaded ?? (previous?.source.url === url ? previous?.value : undefined),
    }).asReadonly(),
    group: computed(() => (_detail.hasValue() ? _detail.value() : undefined)),
    groupLoading: _detail.isLoading,
    groupError: computed(() =>
      _detail.error() ? problemMessage(_detail.error(), "We couldn't open this group.") : null,
    ),
  })),
  withMethods((store, http = inject(HttpClient), toasts = inject(ToastStore)) => {
    const applySearch = rxMethod<string>(
      pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        // The field may have been cleared meanwhile, by the person or by a team switch.
        filter((query) => query === store.search().trim() && query !== store._query()),
        tap((query) => patchState(store, { _query: query, page: 1 })),
      ),
    );

    /** Runs one change and closes the dialog; a failure is the caller's to show. */
    async function write(request: Observable<unknown>, message: string): Promise<void> {
      patchState(store, { saving: true });

      try {
        await firstValueFrom(request);
        patchState(store, { selection: null });
        toasts.show({ message });
      } finally {
        patchState(store, { saving: false });
      }
    }

    /**
     * Loads the list again after a change. `reload()` does nothing while a request is in flight,
     * and that response may predate the change; setting the value cancels it first.
     */
    function refresh(): void {
      store._list.set(store.result());
      store._list.reload();
    }

    /** A 409 is also a taken name, which the person fixes in the form; only a new version is stale. */
    async function isStale(url: string, group: ContactGroup): Promise<boolean> {
      const fresh = await firstValueFrom(http.get<ContactGroup>(url)).catch(() => null);

      return fresh !== null && fresh.version !== group.version;
    }

    return {
      setSearch(search: string): void {
        patchState(store, { search });
        applySearch(search.trim());
      },

      clearSearch(): void {
        patchState(store, { search: '', _query: '', page: 1 });
      },

      /**
       * Ignores a page that does not exist: the pager's buttons stay focusable at either end. While
       * the list loads, `result` may still count the previous search, so no page can be checked.
       */
      goTo(page: number): void {
        const current = store.result();

        if (
          current &&
          !store.loading() &&
          page >= 1 &&
          (page - 1) * current.pageSize < current.totalCount
        ) {
          patchState(store, { page });
        }
      },

      reload(): void {
        store._list.reload();
      },

      reloadGroup(): void {
        store._detail.reload();
      },

      select(selection: GroupSelection | null): void {
        patchState(store, { selection });
      },

      async create(request: CreateContactGroupRequest): Promise<SaveFailure | null> {
        const count = request.members.length;

        try {
          await write(
            http.post<ContactGroup>(`${store._url()}`, request),
            `${request.name} created with ${count} ${count === 1 ? 'person' : 'people'}`,
          );
          refresh();

          return null;
        } catch (error) {
          return { error, stale: false };
        }
      },

      async update(
        group: ContactGroup,
        request: CreateContactGroupRequest,
      ): Promise<SaveFailure | null> {
        const url = `${store._url()}/${group.id}`;
        const body: UpdateContactGroupRequest = { ...request, version: group.version };

        try {
          await write(http.put<ContactGroup>(url, body), `${request.name} updated`);
          refresh();

          return null;
        } catch (error) {
          return { error, stale: problemStatus(error) === 409 && (await isStale(url, group)) };
        }
      },

      /** Rejects with the failed response. */
      async remove(group: ContactGroupSummary): Promise<void> {
        const shown = store.result();

        await write(http.delete<void>(`${store._url()}/${group.id}`), `${group.name} deleted`);

        // The deletion may have emptied the last page, whether it is on screen or still loading.
        const lastPage = shown
          ? Math.max(1, Math.ceil((shown.totalCount - 1) / shown.pageSize))
          : 1;
        patchState(store, { page: Math.min(store.page(), lastPage) });
        refresh();
      },
    };
  }),
);
