import { HttpTestingController } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SessionStore } from '@core/auth/session-store';
import { ToastStore } from '@core/feedback/toast-store';
import {
  communicationsTeam,
  hrTeam,
  memberUser,
  provideSessionTesting,
  seedSession,
} from '@testing/session';
import { vi } from 'vitest';
import { TemplateEditor } from './template-editor';

@Component({ template: 'list' })
class ListStub {}

const url = `/api/teams/${communicationsTeam.id}/templates`;
const id = '0199fc10-0000-7e4b-9c3d-2f1a0b9c8d70';
const template = {
  id,
  authorId: 'user-1',
  authorName: 'Maria Lopez',
  name: 'Office closure',
  subject: 'Closed on [date]',
  // As the API writes it, without the semicolon TipTap would add.
  bodyHtml: '<p style="text-align: center">Hi everyone</p>',
  recipients: [
    { address: 'ana@example.org', type: 'To' },
    { address: 'bo@example.org', type: 'Cc' },
  ],
  attachments: [] as unknown[],
  dateCreated: '2026-11-01T12:00:00Z',
  dateModified: '2026-11-01T12:00:00Z',
  lastEditedByName: 'Maria Lopez',
  version: 'AAAAAAAAB9E=',
};
const attachment = {
  id: 'att-1',
  fileName: 'guide.pdf',
  documentType: 'Pdf',
  contentType: 'application/pdf',
  sizeBytes: 2048,
  status: 'Pending',
  failureReason: null,
  dateCreated: '2026-11-01T12:00:00Z',
};

describe('TemplateEditor', () => {
  let harness: RouterTestingHarness;
  let backend: HttpTestingController;
  let editor: TemplateEditor;
  let root: HTMLElement;

  async function open(path: string, teamId = communicationsTeam.id) {
    TestBed.configureTestingModule({
      providers: [
        provideSessionTesting(),
        provideRouter(
          [
            { path: 'templates', component: ListStub },
            { path: 'templates/new', component: TemplateEditor },
            { path: 'templates/:id', component: TemplateEditor },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    seedSession(memberUser, teamId);
    backend = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
    editor = await harness.navigateByUrl(path, TemplateEditor);
    root = harness.routeNativeElement!;
    backend.expectOne(`/api/teams/${teamId}`).flush({ serviceAccountEmail: 'news@example.org' });
  }

  async function openExisting(overrides: object = {}, teamId = communicationsTeam.id) {
    await open(`/templates/${id}`, teamId);
    backend.expectOne(`/api/teams/${teamId}/templates/${id}`).flush({ ...template, ...overrides });
    await settle();
  }

  async function settle() {
    await harness.fixture.whenStable();
  }

  function click(label: string) {
    const target = [...root.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label,
    );
    if (!target) throw new Error(`Button missing: ${label}`);
    target.click();
  }

  async function type(selector: string, value: string) {
    const field = root.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function writeBody(text: string) {
    root.querySelector('.rte-doc p')!.textContent = text;
    await new Promise((resolve) => setTimeout(resolve, 0));
    await settle();
  }

  async function pickFile(name: string) {
    const picker = root.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(picker, 'files', { value: [new File(['x'], name)], configurable: true });
    picker.dispatchEvent(new Event('change'));
    await settle();
  }

  /** The next request, once the code before it has run. */
  function request(method: string, target: string) {
    return vi.waitFor(() => backend.expectOne((r) => r.method === method && r.url === target));
  }

  function currentUrl() {
    return TestBed.inject(Router).url;
  }

  afterEach(() => {
    backend.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('lists what a new template still needs', async () => {
    await open('/templates/new');
    await settle();
    expect(root.textContent).toContain('Not saved yet');
    expect(root.textContent).toContain('<news@example.org>');

    click('Save template');
    await settle();

    expect(root.textContent).toContain('Fix 2 things before saving.');
    expect(root.textContent).toContain('Name your template');
    expect(root.textContent).toContain('Write a message');

    document.body.append(root);
    click('Name your template');
    expect(document.activeElement?.id).toBe('template-name');

    await type('#template-name', 'Weekly update');
    expect(root.textContent).toContain('Fix 1 thing before saving.');
  });

  it('creates a template, uploads its files, then returns to the list', async () => {
    await open('/templates/new');
    await settle();
    await type('#template-name', ' Weekly update ');
    await writeBody('Hi team');
    // Typed but not added: it is still meant to be saved.
    await type('#composer-to', 'ana@example.org');
    await pickFile('guide.pdf');
    expect(root.textContent).toContain('Uploads when you save');
    expect(editor.hasUnsavedChanges()).toBe(true);

    click('Save template');
    const create = await request('POST', url);
    expect(create.request.body).toEqual({
      name: 'Weekly update',
      subject: '',
      bodyHtml: '<p>Hi team</p>',
      recipients: [{ address: 'ana@example.org', type: 'To' }],
    });
    create.flush(template);
    const upload = await request('POST', `${url}/${id}/attachments`);
    expect((upload.request.body as FormData).get('file')).toBeInstanceOf(File);
    upload.flush(attachment);

    await vi.waitFor(() => expect(currentUrl()).toBe('/templates'));
    expect(TestBed.inject(ToastStore).toasts()[0].message).toBe('Template saved');
  });

  it('opens the saved template when one of its files could not be attached', async () => {
    await open('/templates/new');
    await settle();
    await type('#template-name', 'Weekly update');
    await writeBody('Hi team');
    await pickFile('guide.pdf');
    click('Save template');
    (await request('POST', url)).flush(template);
    (await request('POST', `${url}/${id}/attachments`)).flush(
      { detail: 'Storage is full.' },
      { status: 400, statusText: 'Bad request' },
    );

    await vi.waitFor(() => expect(currentUrl()).toBe(`/templates/${id}`));
    (await request('GET', `/api/teams/${communicationsTeam.id}`)).flush({});
    (await request('GET', `${url}/${id}`)).flush(template);
    await settle();
    expect(harness.routeNativeElement!.textContent).toContain('guide.pdf: Storage is full.');

    // The router keeps the page for another template, which the warning is not about.
    await harness.navigateByUrl('/templates/copy-1');
    (await request('GET', `${url}/copy-1`)).flush({ ...template, id: 'copy-1' });
    await settle();
    expect(harness.routeNativeElement!.textContent).not.toContain('Storage is full.');
  });

  it.each([
    ['another page', communicationsTeam.id, 'Open'],
    ['another team', hrTeam.id, undefined],
  ])('reports files that failed after leaving for %s', async (_, teamId, action) => {
    await open('/templates/new');
    await settle();
    await type('#template-name', 'Weekly update');
    await writeBody('Hi team');
    await pickFile('guide.pdf');
    click('Save template');
    (await request('POST', url)).flush(template);
    const upload = await request('POST', `${url}/${id}/attachments`);
    TestBed.inject(SessionStore).selectTeam(teamId);
    await harness.navigateByUrl('/templates');

    upload.flush({ detail: 'Storage is full.' }, { status: 400, statusText: 'Bad request' });

    const toasts = TestBed.inject(ToastStore).toasts;
    await vi.waitFor(() =>
      expect(toasts().at(-1)!.message).toContain('guide.pdf: Storage is full.'),
    );
    expect(toasts().at(-1)!.action?.label).toBe(action);
    expect(currentUrl()).toBe('/templates');
  });

  it('puts a taken name on the name field', async () => {
    await open('/templates/new');
    await settle();
    await type('#template-name', 'Weekly update');
    await writeBody('Hi team');
    click('Save template');
    (await request('POST', url)).flush(
      { detail: 'The team already has a template with this name.' },
      { status: 409, statusText: 'Conflict' },
    );
    await vi.waitFor(async () => {
      await settle();
      expect(root.querySelector('#template-name-error')?.textContent).toContain('already has');
    });

    expect(root.querySelector<HTMLInputElement>('#template-name')!.value).toBe('Weekly update');
    expect(editor.hasUnsavedChanges()).toBe(true);
  });

  it('shows a saved template and saves changes with its version', async () => {
    await openExisting();
    expect(root.querySelector<HTMLElement>('.rte-doc p')!.style.textAlign).toBe('center');
    expect(root.textContent).toContain('bo@example.org');
    expect(editor.hasUnsavedChanges()).toBe(false);

    await type('#composer-subject', 'Closed');
    expect(root.textContent).toContain('Unsaved changes');
    click('Save template');
    const update = await request('PUT', `${url}/${id}`);
    expect(update.request.body).toEqual({
      name: template.name,
      subject: 'Closed',
      bodyHtml: template.bodyHtml,
      recipients: template.recipients,
      version: template.version,
    });
    // Lets the fields turn read-only first, as they do while a real request runs.
    await settle();
    update.flush({ ...template, subject: 'Closed', version: 'AAAAAAAAB9I=' });
    await vi.waitFor(() => expect(editor.hasUnsavedChanges()).toBe(false));
    // The fields are editable again by now, which must not count as a change.
    await settle();
    expect(editor.hasUnsavedChanges()).toBe(false);
    expect(root.textContent).not.toContain('Unsaved changes');
    expect(currentUrl()).toBe(`/templates/${id}`);
  });

  describe('while another template is opened', () => {
    const other = { ...template, id: 'other-1', name: 'Payroll', subject: 'Payday' };

    async function openOther() {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      await harness.navigateByUrl('/templates/other-1');
      (await request('GET', `${url}/other-1`)).flush(other);
      await settle();
      await type('#composer-subject', 'Payday moved');
    }

    /** Lets the code that waits for a response run to its end. */
    async function finish() {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await settle();
    }

    function expectOtherUntouched() {
      expect(root.querySelector<HTMLInputElement>('#template-name')!.value).toBe('Payroll');
      expect(root.querySelector<HTMLInputElement>('#composer-subject')!.value).toBe('Payday moved');
      expect(root.querySelector('#template-name-error')).toBeNull();
      expect(editor.hasUnsavedChanges()).toBe(true);
      expect(currentUrl()).toBe('/templates/other-1');
    }

    it('keeps a finished save away from it', async () => {
      await openExisting();
      await type('#composer-subject', 'Closed');
      click('Save template');
      const update = await request('PUT', `${url}/${id}`);
      await openOther();

      update.flush({ ...template, subject: 'Closed', version: 'AAAAAAAAB9I=' });
      await finish();

      expectOtherUntouched();
      click('Save template');
      const next = await request('PUT', `${url}/other-1`);
      expect(next.request.body).toMatchObject({ name: 'Payroll', version: other.version });
      next.flush(other);
      await finish();
    });

    it('keeps a failed save away from it', async () => {
      await openExisting();
      await type('#composer-subject', 'Closed');
      click('Save template');
      const update = await request('PUT', `${url}/${id}`);
      await openOther();

      update.flush({ detail: 'Try later.' }, { status: 400, statusText: 'Bad request' });
      await finish();

      expectOtherUntouched();
      expect(root.textContent).not.toContain('Try later.');
    });

    it.each([
      ['finished', null, { status: 204, statusText: 'No content' }, 'Template deleted'],
      [
        'failed',
        { detail: 'Try later.' },
        { status: 400, statusText: 'Bad request' },
        'Try later.',
      ],
    ])('keeps a %s delete away from it', async (_, body, status, message) => {
      await openExisting();
      click('Delete template');
      await settle();
      [...root.querySelectorAll<HTMLButtonElement>('dialog button')].at(-1)!.click();
      const removal = await request('DELETE', `${url}/${id}`);
      await openOther();
      expect(root.querySelector('dialog')).toBeNull();

      removal.flush(body, status);
      await finish();

      expectOtherUntouched();
      expect(TestBed.inject(ToastStore).toasts().at(-1)!.message).toBe(message);
    });
  });

  it('offers to reload a template someone else saved', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await openExisting();
    await type('#composer-subject', 'Mine');
    click('Save template');
    const conflict = { status: 409, statusText: 'Conflict' };
    (await request('PUT', `${url}/${id}`)).flush({ detail: 'Changed.' }, conflict);
    const theirs = { ...template, subject: 'Theirs', version: 'AAAAAAAAB9I=' };
    (await request('GET', `${url}/${id}`)).flush(theirs);
    await vi.waitFor(async () => {
      await settle();
      expect(root.textContent).toContain('Someone else changed this template');
    });

    click('Reload template');
    (await request('GET', `${url}/${id}`)).flush(theirs);
    await settle();
    expect(root.querySelector<HTMLInputElement>('#composer-subject')!.value).toBe('Theirs');
    expect(root.textContent).not.toContain('Someone else changed');
  });

  it('uploads at once to a saved template and follows the file until it is stored', async () => {
    await openExisting();
    await type('#composer-subject', 'Edited');
    await pickFile('guide.pdf');
    (await request('POST', `${url}/${id}/attachments`)).flush(attachment);
    await settle();
    expect(root.querySelector('app-attachment-list')!.textContent).toContain('Uploading…');

    const poll = await vi.waitFor(
      () => backend.expectOne(`${url}/${id}/attachments/${attachment.id}`),
      { timeout: 3000 },
    );
    poll.flush({ ...attachment, status: 'Uploaded' });
    await settle();

    expect(root.querySelector('app-attachment-list')!.textContent).toContain('Uploaded');
    // A file arriving must not reset what is being typed.
    expect(root.querySelector<HTMLInputElement>('#composer-subject')!.value).toBe('Edited');

    click('Remove guide.pdf');
    (await request('DELETE', `${url}/${id}/attachments/${attachment.id}`)).flush(null);
    await settle();
    expect(root.querySelector('app-attachment-list')!.textContent).not.toContain('guide.pdf');
  });

  it('only shows the template to a member', async () => {
    await openExisting({ attachments: [{ ...attachment, status: 'Uploaded' }] }, hrTeam.id);

    expect(root.textContent).toContain('Only an administrator of this team');
    expect(root.textContent).toContain('ana@example.org');
    expect(root.textContent).toContain('guide.pdf');
    expect(root.querySelector('.rte-doc')!.getAttribute('contenteditable')).toBe('false');
    expect(root.querySelector('input, .rte-toolbar, .actionbar')).toBeNull();
    expect(editor.hasUnsavedChanges()).toBe(false);
  });

  it('previews, duplicates, and deletes', async () => {
    await openExisting();
    click('Preview');
    await settle();
    expect(root.querySelector('dialog')!.textContent).toContain('Hi everyone');
    click('Close');
    await settle();

    click('Duplicate');
    (await request('POST', `${url}/${id}/duplicate`)).flush({ ...template, id: 'copy-1' });
    await vi.waitFor(() =>
      expect(TestBed.inject(ToastStore).toasts()[0].message).toBe('Template duplicated'),
    );
    await settle();

    click('Delete template');
    await settle();
    [...root.querySelectorAll<HTMLButtonElement>('dialog button')].at(-1)!.click();
    (await request('DELETE', `${url}/${id}`)).flush(null);
    await vi.waitFor(() => expect(currentUrl()).toBe('/templates'));
  });

  it('holds a delete back while a duplicate is still being made', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    await openExisting();
    click('Duplicate');
    const duplicate = await request('POST', `${url}/${id}/duplicate`);
    click('Delete');
    await settle();
    const confirm = [...root.querySelectorAll<HTMLButtonElement>('dialog button')].at(-1)!;
    expect(confirm.disabled).toBe(true);

    duplicate.flush({ ...template, id: 'copy-1' });
    await vi.waitFor(async () => {
      await settle();
      expect(confirm.disabled).toBe(false);
    });
    confirm.click();
    (await request('DELETE', `${url}/${id}`)).flush(null);
    await vi.waitFor(() => expect(currentUrl()).toBe('/templates'));
  });

  it('returns to the list when the team changes, without asking a second time', async () => {
    await openExisting();
    await type('#composer-subject', 'Edited');
    expect(editor.hasUnsavedChanges()).toBe(true);

    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    expect(editor.hasUnsavedChanges()).toBe(false);
    await vi.waitFor(async () => {
      await settle();
      expect(currentUrl()).toBe('/templates');
    });
  });
});
