import { httpResource } from '@angular/common/http';
import { computed, inject, linkedSignal } from '@angular/core';
import { EmailTemplateSort, EmailTemplateSummary } from '@core/api/email-template.model';
import { Paginated } from '@core/api/paginated.model';
import { problemMessage } from '@core/api/problem-message';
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
import { debounceTime, filter, firstValueFrom, pipe, tap } from 'rxjs';
import { TemplateData, templatesUrl } from './template-data';

const PAGE_SIZE = 25;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * The active team's templates, one page at a time, and what the list does to them. Scoped to the
 * Templates page; switching team starts over on the first page.
 */
export const TemplatesStore = signalStore(
  withState<{ sort: EmailTemplateSort; saving: boolean }>({ sort: 'LastEdited', saving: false }),
  withComputed((_, session = inject(SessionStore)) => ({
    team: session.activeTeam,
    canManage: computed(() => session.can('ManageTeamTemplates')),
    canDuplicate: computed(() =>
      session.can(['ManageTeamTemplates', 'DuplicateTeamEmails'], 'all'),
    ),
    _url: computed(() => {
      const team = session.activeTeam();

      return team ? templatesUrl(team.id) : undefined;
    }),
  })),
  withLinkedState(({ _url }) => ({
    page: linkedSignal({ source: _url, computation: () => 1 }),
    /** The text in the search field; `query` follows it once the person stops typing. */
    search: linkedSignal({ source: _url, computation: () => '' }),
    query: linkedSignal({ source: _url, computation: () => '' }),
    /** The template that was just created or duplicated, to point it out in the list. */
    newId: linkedSignal({ source: _url, computation: (): string | null => null }),
  })),
  withProps(({ _url, page, query, sort }) => ({
    _list: httpResource<Paginated<EmailTemplateSummary>>(() => {
      const url = _url();
      const search = query();

      return url
        ? {
            url,
            params: {
              page: page(),
              pageSize: PAGE_SIZE,
              sort: sort(),
              ...(search ? { search } : {}),
            },
          }
        : undefined;
    }),
  })),
  withComputed(({ _url, _list }) => ({
    loading: _list.isLoading,
    loadError: computed(() =>
      _list.error() && !_list.isLoading()
        ? problemMessage(_list.error(), "We couldn't load the templates.")
        : null,
    ),
    /** Keeps the last page while the next one loads, but never another team's. */
    result: linkedSignal<
      { url: string | undefined; loaded: Paginated<EmailTemplateSummary> | undefined },
      Paginated<EmailTemplateSummary> | undefined
    >({
      source: () => ({ url: _url(), loaded: _list.hasValue() ? _list.value() : undefined }),
      computation: ({ url, loaded }, previous) =>
        loaded ?? (previous?.source.url === url ? previous?.value : undefined),
    }).asReadonly(),
  })),
  withMethods((store, data = inject(TemplateData), toasts = inject(ToastStore)) => {
    const applySearch = rxMethod<string>(
      pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        // The field may have been cleared meanwhile, by the person or by a team switch.
        filter((query) => query === store.search().trim() && query !== store.query()),
        tap((query) => patchState(store, { query, page: 1 })),
      ),
    );

    /**
     * Loads the list again after a change. `reload()` does nothing while a request is in flight,
     * and that response may predate the change; setting the value cancels it first.
     */
    function refresh(): void {
      store._list.set(store.result());
      store._list.reload();
    }

    return {
      setSearch(search: string): void {
        patchState(store, { search });
        applySearch(search.trim());
      },

      clearSearch(): void {
        patchState(store, { search: '', query: '', page: 1 });
      },

      setSort(sort: EmailTemplateSort): void {
        patchState(store, { sort, page: 1 });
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

      pointOut(newId: string): void {
        patchState(store, { newId });
      },

      /** Returns the copy's id, or `null` after a failure, which it reports itself. */
      async duplicate(template: EmailTemplateSummary): Promise<string | null> {
        const team = store.team();

        if (!team || store.saving()) {
          return null;
        }

        patchState(store, { saving: true });

        try {
          const copy = await firstValueFrom(data.duplicate(team.id, template.id));

          if (store.team()?.id === team.id) {
            // The newest template leads the list by last edit, on its first page.
            patchState(store, {
              newId: copy.id,
              page: store.sort() === 'LastEdited' ? 1 : store.page(),
            });
            refresh();
          }

          return copy.id;
        } catch (error) {
          toasts.show({
            tone: 'error',
            message: problemMessage(error, "We couldn't duplicate the template."),
          });

          return null;
        } finally {
          patchState(store, { saving: false });
        }
      },

      /** Rejects with the failed response. */
      async remove(template: EmailTemplateSummary): Promise<void> {
        const team = store.team();
        const shown = store.result();

        if (!team || store.saving()) {
          return;
        }

        patchState(store, { saving: true });

        try {
          await firstValueFrom(data.remove(team.id, template.id));
          toasts.show({ message: 'Template deleted' });

          if (store.team()?.id === team.id) {
            // The deletion may have emptied the last page, whether it is on screen or still loading.
            const lastPage = shown
              ? Math.max(1, Math.ceil((shown.totalCount - 1) / shown.pageSize))
              : 1;

            patchState(store, { page: Math.min(store.page(), lastPage) });
            refresh();
          }
        } finally {
          patchState(store, { saving: false });
        }
      },
    };
  }),
);
