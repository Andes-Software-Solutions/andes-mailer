import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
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
import { Templates } from './templates';

const url = `/api/teams/${communicationsTeam.id}/templates`;
const summary = {
  id: '0199fc10-0000-7e4b-9c3d-2f1a0b9c8d70',
  name: 'Office closure',
  subject: 'Office closure – [Holiday]',
  recipientCount: 5,
  recipientPreview: ['ana@example.org', 'bo@example.org'],
  attachmentCount: 1,
  dateCreated: '2026-11-01T12:00:00Z',
  dateModified: '2026-11-01T12:00:00Z',
  lastEditedByName: 'Maria Lopez',
};
const copy = {
  ...summary,
  id: '0199fc10-0000-7e4b-9c3d-2f1a0b9c8d71',
  name: 'Office closure (copy)',
};
const page = { items: [summary], page: 1, pageSize: 25, totalCount: 1 };

describe('Templates', () => {
  let fixture: ComponentFixture<Templates>;
  let backend: HttpTestingController;
  let root: HTMLElement;

  function start(teamId = communicationsTeam.id) {
    TestBed.configureTestingModule({ providers: [provideSessionTesting(), provideRouter([])] });
    seedSession(memberUser, teamId);
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Templates);
    root = fixture.nativeElement;
    TestBed.tick();
  }

  function list(endpoint = url) {
    return backend.expectOne((r) => r.url === endpoint && r.method === 'GET');
  }

  async function render() {
    start();
    list().flush(page);
    await fixture.whenStable();
  }

  async function click(label: string) {
    const target = [...root.querySelectorAll<HTMLElement>('button, a')].find(
      (b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label,
    );
    if (!target) throw new Error(`Button missing: ${label}`);
    target.click();
    TestBed.tick();
    await Promise.resolve();
  }

  afterEach(() => {
    backend.verify();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('lists templates by last edit, with who they go to and who edited them', async () => {
    start();
    expect(root.querySelector('[aria-busy=true]')).not.toBeNull();
    const request = list();
    expect(request.request.params.get('sort')).toBe('LastEdited');
    request.flush(page);
    await fixture.whenStable();

    expect(root.querySelector('a.template-name')?.getAttribute('href')).toBe(
      `/templates/${summary.id}`,
    );
    expect(root.textContent).toContain('ana@example.org, bo@example.org +3');
    expect(root.textContent).toContain('by Maria Lopez');
  });

  it('retries a failed load and shows the empty state', async () => {
    start();
    list().flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    await click('Try again');
    list().flush({ ...page, items: [], totalCount: 0 });
    await fixture.whenStable();

    expect(root.textContent).toContain('No templates yet');
  });

  it('searches after a pause, names the search with no results, and clears it', async () => {
    await render();
    const field = root.querySelector<HTMLInputElement>('input[type=search]')!;
    field.value = 'payroll';
    field.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, 350));
    TestBed.tick();
    const request = list();
    expect(request.request.params.get('search')).toBe('payroll');
    request.flush({ ...page, items: [], totalCount: 0 });
    await fixture.whenStable();
    expect(root.textContent).toContain('No templates match “payroll”');

    await click('Clear search');
    list().flush(page);
    await fixture.whenStable();
    expect(root.textContent).toContain(summary.name);
  });

  it('sorts by name', async () => {
    await render();
    const select = root.querySelector('select')!;
    select.value = 'Name';
    select.dispatchEvent(new Event('change'));
    TestBed.tick();

    const request = list();
    expect(request.request.params.get('sort')).toBe('Name');
    request.flush(page);
  });

  it('points out a duplicate and offers to open it', async () => {
    await render();
    await click(`Duplicate ${summary.name}`);
    backend.expectOne(`${url}/${summary.id}/duplicate`).flush(copy);
    await vi.waitFor(() => {
      TestBed.tick();
      list().flush({ ...page, items: [copy, summary], totalCount: 2 });
    });
    await fixture.whenStable();

    expect(root.querySelector('tr.is-new')?.textContent).toContain(copy.name);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const toasts = TestBed.inject(ToastStore);
    expect(toasts.toasts()[0].message).toBe('Template duplicated');
    toasts.act(toasts.toasts()[0].id);
    expect(navigate).toHaveBeenCalledWith(['/templates', copy.id]);
  });

  it('does not open a duplicate in another team', async () => {
    await render();
    await click(`Duplicate ${summary.name}`);
    backend.expectOne(`${url}/${summary.id}/duplicate`).flush(copy);
    await vi.waitFor(() => {
      TestBed.tick();
      list().flush(page);
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const toasts = TestBed.inject(ToastStore);

    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    list(`/api/teams/${hrTeam.id}/templates`).flush(page);
    toasts.act(toasts.toasts()[0].id);

    expect(navigate).not.toHaveBeenCalled();
    expect(toasts.toasts()[0].message).toBe(
      `Switch to ${communicationsTeam.name} to open this template.`,
    );
  });

  it('offers no way to open a duplicate that arrives after a team switch', async () => {
    await render();
    await click(`Duplicate ${summary.name}`);
    const duplicate = backend.expectOne(`${url}/${summary.id}/duplicate`);
    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    list(`/api/teams/${hrTeam.id}/templates`).flush(page);

    duplicate.flush(copy);

    const toasts = TestBed.inject(ToastStore).toasts;
    await vi.waitFor(() => expect(toasts()[0].message).toBe('Template duplicated'));
    expect(toasts()[0].action).toBeNull();
  });

  it('asks before deleting, shows a failure, then refreshes the list', async () => {
    await render();
    await click('Delete');
    await fixture.whenStable();
    expect(root.textContent).toContain('Delete this template?');

    await click('Delete template');
    backend
      .expectOne((r) => r.method === 'DELETE')
      .flush({ detail: 'Changed meanwhile.' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => {
      TestBed.tick();
      expect(root.textContent).toContain('Changed meanwhile.');
    });

    await click('Delete template');
    backend.expectOne((r) => r.method === 'DELETE').flush(null);
    await vi.waitFor(() => {
      TestBed.tick();
      list().flush({ ...page, items: [], totalCount: 0 });
    });
    await fixture.whenStable();
    expect(root.querySelector('dialog')).toBeNull();
    expect(root.textContent).toContain('No templates yet');
  });

  it('offers members nothing they cannot do, and follows a team switch', async () => {
    await render();
    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    list(`/api/teams/${hrTeam.id}/templates`).flush(page);
    await fixture.whenStable();

    expect(root.querySelector('a.template-name')).not.toBeNull();
    expect(root.textContent).not.toContain('New template');
    expect(root.querySelector('app-template-actions')).toBeNull();
    expect(root.querySelector('.quick')).toBeNull();
  });

  it('shows cards on phones', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    await render();

    expect(root.querySelector('table')).toBeNull();
    expect(root.querySelector('.mcard')?.textContent).toContain(summary.subject);
  });
});
