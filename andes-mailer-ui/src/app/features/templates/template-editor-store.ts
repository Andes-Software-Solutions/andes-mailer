import { httpResource } from '@angular/common/http';
import { computed, inject } from '@angular/core';
import { EmailAttachment } from '@core/api/email-content.model';
import { CreateEmailTemplateRequest, EmailTemplate } from '@core/api/email-template.model';
import { problemMessage, problemStatus } from '@core/api/problem-message';
import { Team } from '@core/api/team.model';
import { SessionStore } from '@core/auth/session-store';
import { ToastStore } from '@core/feedback/toast-store';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { AttachmentItem } from '@shared/email-composer/attachment-rules';
import {
  EMPTY,
  Observable,
  catchError,
  concatMap,
  exhaustMap,
  firstValueFrom,
  forkJoin,
  map,
  of,
  pipe,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { TemplateData } from './template-data';

export type EditorStatus = 'idle' | 'new' | 'loading' | 'loaded' | 'error';

export type SaveResult =
  | { readonly kind: 'saved' }
  /** `problems` names each picked file that could not be attached. */
  | { readonly kind: 'created'; readonly id: string; readonly problems: readonly string[] }
  | { readonly kind: 'name-taken' | 'failed'; readonly message: string }
  /** Someone else saved the template since it was opened, so saving again would only fail again. */
  | { readonly kind: 'stale' };

/** A picked file the server has not received yet. */
interface PendingFile {
  readonly id: string;
  readonly file: File;
  readonly sending: boolean;
  readonly error: string | null;
}

interface EditorState {
  template: EmailTemplate | null;
  status: EditorStatus;
  loadError: string | null;
  busy: 'saving' | 'duplicating' | 'deleting' | null;
  /** Apart from the template: files change on their own, and must not reset the form. */
  attachments: readonly EmailAttachment[];
  pending: readonly PendingFile[];
  removing: readonly string[];
  /** The template was created or deleted, so nothing on the page is left to lose. */
  finished: boolean;
}

const POLL_MS = 2000;

let nextFileId = 0;

function isUploading({ status }: EmailAttachment): boolean {
  return status === 'Pending' || status === 'Uploading';
}

/**
 * One template in the editor: a new one, or an existing one with its files. Scoped to the editor
 * page and to the team that was active when it opened. The API attaches files only to a saved
 * template, so a new template holds its files until it is created.
 */
export const TemplateEditorStore = signalStore(
  withState<EditorState>({
    template: null,
    status: 'idle',
    loadError: null,
    busy: null,
    attachments: [],
    pending: [],
    removing: [],
    finished: false,
  }),
  withProps((_, session = inject(SessionStore)) => ({
    _session: session,
    team: session.activeTeam(),
  })),
  withProps(({ team }) => ({
    _team: httpResource<Team>(() => (team ? `/api/teams/${team.id}` : undefined)),
  })),
  withComputed(({ _session, _team, team, attachments, pending, removing }) => ({
    /** `false` once the person switched to another team. */
    onTeam: computed(() => _session.activeTeam()?.id === team?.id),
    canManage: computed(() => _session.can('ManageTeamTemplates')),
    canAttach: computed(() => _session.can(['ManageTeamTemplates', 'CanAttachDocuments'], 'all')),
    canDuplicate: computed(() =>
      _session.can(['ManageTeamTemplates', 'DuplicateTeamEmails'], 'all'),
    ),
    /** The mailbox the team sends from; empty until it is known. */
    mailbox: computed(() => (_team.hasValue() ? _team.value().serviceAccountEmail : '')),
    files: computed<readonly AttachmentItem[]>(() => [
      ...attachments().map(({ id, fileName, sizeBytes, status, failureReason }) => ({
        id,
        fileName,
        sizeBytes,
        status,
        error: failureReason,
        removable: !removing().includes(id),
      })),
      ...pending().map(({ id, file, sending, error }) => ({
        id,
        fileName: file.name,
        sizeBytes: file.size,
        status: error
          ? ('Failed' as const)
          : sending
            ? ('Uploading' as const)
            : ('Waiting' as const),
        error,
        removable: !sending,
      })),
    ]),
    /** Whether leaving now would lose a file. */
    hasUnsentFiles: computed(() => pending().some(({ error }) => error === null)),
    /** The files to ask about, as one string so an unchanged list doesn't restart the polling. */
    _uploading: computed(() =>
      attachments()
        .filter(isUploading)
        .map(({ id }) => id)
        .join(','),
    ),
  })),
  withMethods((store, data = inject(TemplateData), toasts = inject(ToastStore)) => {
    const teamId = store.team?.id ?? '';

    function patchPending(id: string, change: Partial<PendingFile>): void {
      patchState(store, ({ pending }) => ({
        pending: pending.map((item) => (item.id === id ? { ...item, ...change } : item)),
      }));
    }

    /** Sends one file; emits what went wrong, or `null` once the server has it. */
    function send(templateId: string, { id, file }: PendingFile): Observable<string | null> {
      patchPending(id, { sending: true });

      return data.attach(teamId, templateId, file).pipe(
        tap((attachment) => {
          // Another template may have been opened meanwhile.
          if (store.template()?.id === templateId) {
            patchState(store, ({ attachments }) => ({ attachments: [...attachments, attachment] }));
          }

          patchState(store, ({ pending }) => ({ pending: pending.filter((p) => p.id !== id) }));
        }),
        map(() => null),
        catchError((error: unknown) => {
          const message = problemMessage(error, "The file couldn't be attached.");

          patchPending(id, { sending: false, error: message });

          return of(message);
        }),
      );
    }

    const load = rxMethod<string | undefined>(
      pipe(
        tap((id) =>
          patchState(store, {
            template: null,
            status: id ? 'loading' : 'new',
            loadError: null,
            attachments: [],
            pending: [],
            removing: [],
          }),
        ),
        switchMap((id) =>
          id
            ? data.get(teamId, id).pipe(
                tap((template) =>
                  patchState(store, {
                    template,
                    attachments: template.attachments,
                    status: 'loaded',
                  }),
                ),
                catchError((error: unknown) => {
                  patchState(store, {
                    status: 'error',
                    loadError: problemMessage(error, "We couldn't open this template."),
                  });

                  return EMPTY;
                }),
              )
            : EMPTY,
        ),
      ),
    );

    // One at a time, so each file is checked against the total the ones before it left.
    const upload = rxMethod<{ templateId: string; item: PendingFile }>(
      concatMap(({ templateId, item }) => send(templateId, item)),
    );

    /** Asks about the files being stored until each one is stored or has failed. */
    const poll = rxMethod<string>(
      switchMap((ids) => {
        const templateId = store.template()?.id;

        return ids && templateId
          ? timer(POLL_MS, POLL_MS).pipe(
              exhaustMap(() =>
                forkJoin(
                  ids.split(',').map((id) =>
                    data.attachment(teamId, templateId, id).pipe(
                      map((fresh) => ({ id, fresh })),
                      // Gone means someone removed it. After any other failure the next round asks again.
                      catchError((error: unknown) =>
                        of({ id, fresh: problemStatus(error) === 404 ? null : undefined }),
                      ),
                    ),
                  ),
                ),
              ),
              tap((answers) => {
                const byId = new Map(answers.map(({ id, fresh }) => [id, fresh]));

                patchState(store, ({ attachments }) => ({
                  attachments: attachments
                    .filter(({ id }) => byId.get(id) !== null)
                    .map((attachment) => byId.get(attachment.id) ?? attachment),
                }));
              }),
            )
          : EMPTY;
      }),
    );

    async function create(request: CreateEmailTemplateRequest): Promise<SaveResult> {
      const template = await firstValueFrom(data.create(teamId, request));
      const problems: string[] = [];

      for (const item of store.pending()) {
        const problem = await firstValueFrom(send(template.id, item));

        if (problem) {
          problems.push(`${item.file.name}: ${problem}`);
        }
      }

      patchState(store, { finished: true });

      return { kind: 'created', id: template.id, problems };
    }

    async function update(
      template: EmailTemplate,
      request: CreateEmailTemplateRequest,
    ): Promise<SaveResult> {
      const saved = await firstValueFrom(
        data.update(teamId, template.id, { ...request, version: template.version }),
      );

      // Another template may have been opened meanwhile.
      if (store.template()?.id === saved.id) {
        patchState(store, { template: saved });
      }

      return { kind: 'saved' };
    }

    /** A 409 is also a taken name, which the person fixes in the form; only a new version is stale. */
    async function explain(error: unknown, template: EmailTemplate | null): Promise<SaveResult> {
      const message = problemMessage(error, "We couldn't save the template.");

      if (problemStatus(error) !== 409) {
        return { kind: 'failed', message };
      }

      if (template) {
        const fresh = await firstValueFrom(data.get(teamId, template.id)).catch(() => null);

        if (!fresh) {
          return { kind: 'failed', message };
        }

        if (fresh.version !== template.version) {
          return { kind: 'stale' };
        }
      }

      return { kind: 'name-taken', message };
    }

    return {
      load,
      _poll: poll,

      async save(request: CreateEmailTemplateRequest): Promise<SaveResult> {
        const template = store.template();

        patchState(store, { busy: 'saving' });

        try {
          const result = await (template ? update(template, request) : create(request));

          toasts.show({ message: 'Template saved' });

          return result;
        } catch (error) {
          return await explain(error, template);
        } finally {
          patchState(store, { busy: null });
        }
      },

      addFiles(files: readonly File[]): void {
        const templateId = store.template()?.id;
        const added = files.map((file): PendingFile => ({
          id: `file-${++nextFileId}`,
          file,
          sending: templateId !== undefined,
          error: null,
        }));

        patchState(store, ({ pending }) => ({ pending: [...pending, ...added] }));

        if (templateId) {
          added.forEach((item) => upload({ templateId, item }));
        }
      },

      async removeFile(id: string): Promise<void> {
        const template = store.template();

        if (!template || store.pending().some((item) => item.id === id)) {
          patchState(store, ({ pending }) => ({ pending: pending.filter((p) => p.id !== id) }));

          return;
        }

        patchState(store, ({ removing }) => ({ removing: [...removing, id] }));

        try {
          await firstValueFrom(data.detach(teamId, template.id, id));
          patchState(store, ({ attachments }) => ({
            attachments: attachments.filter((attachment) => attachment.id !== id),
          }));
        } catch (error) {
          toasts.show({
            tone: 'error',
            message: problemMessage(error, "We couldn't remove the file."),
          });
        } finally {
          patchState(store, ({ removing }) => ({ removing: removing.filter((r) => r !== id) }));
        }
      },

      /** Copies the template as last saved. Returns the copy's id, or `null` after a failure. */
      async duplicate(): Promise<string | null> {
        const template = store.template();

        if (!template || store.busy()) {
          return null;
        }

        patchState(store, { busy: 'duplicating' });

        try {
          return (await firstValueFrom(data.duplicate(teamId, template.id))).id;
        } catch (error) {
          toasts.show({
            tone: 'error',
            message: problemMessage(error, "We couldn't duplicate the template."),
          });

          return null;
        } finally {
          patchState(store, { busy: null });
        }
      },

      /**
       * Returns whether the template was deleted: `false` while another request runs. Rejects with the
       * failed response.
       */
      async remove(): Promise<boolean> {
        const template = store.template();

        if (!template || store.busy()) {
          return false;
        }

        patchState(store, { busy: 'deleting' });

        try {
          await firstValueFrom(data.remove(teamId, template.id));

          if (store.template()?.id === template.id) {
            patchState(store, { finished: true });
          }

          toasts.show({ message: 'Template deleted' });

          return true;
        } finally {
          patchState(store, { busy: null });
        }
      },
    };
  }),
  withHooks({ onInit: (store) => store._poll(store._uploading) }),
);
