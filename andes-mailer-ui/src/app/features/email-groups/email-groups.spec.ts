import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
import { EmailGroups } from './email-groups';

const url = `/api/teams/${communicationsTeam.id}/contact-groups`;
const other = `/api/teams/${hrTeam.id}/contact-groups`;
const summary = {
  id: '0199fc10-7a21-7e4b-9c3d-2f1a0b9c8d70',
  name: 'Board',
  description: 'Board members',
  memberCount: 2,
  memberPreview: ['Ada Brown', 'guest@external.org'],
  createdByName: 'Maria Lopez',
  dateCreated: '2026-11-01T12:00:00Z',
  dateModified: '2026-11-01T12:00:00Z',
};
const detail = {
  id: summary.id,
  name: summary.name,
  description: summary.description,
  dateCreated: summary.dateCreated,
  dateModified: summary.dateCreated,
  version: 'AAAAAAAAB9E=',
  members: [
    { address: 'ada@example.org', displayName: 'Ada Brown', userId: 'user-1' },
    { address: 'guest@external.org', displayName: null, userId: null },
  ],
};
const page = { items: [summary], page: 1, pageSize: 25, totalCount: 1 };

describe('Email groups', () => {
  let fixture: ComponentFixture<EmailGroups>;
  let backend: HttpTestingController;
  let root: HTMLElement;

  function start(teamId = communicationsTeam.id) {
    TestBed.configureTestingModule({ providers: provideSessionTesting() });
    seedSession(memberUser, teamId);
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EmailGroups);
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

  function button(label: string) {
    const target = [...root.querySelectorAll('button')].find(
      (b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label,
    );
    if (!target) throw new Error(`Button missing: ${label}`);
    return target;
  }

  function click(label: string) {
    button(label).click();
    TestBed.tick();
  }

  function type(selector: string, value: string) {
    const field = root.querySelector<HTMLInputElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    TestBed.tick();
    return field;
  }

  function paste(text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    root.querySelector('#group-address')!.dispatchEvent(event);
    TestBed.tick();
    return event;
  }

  function matchWidth(width: number) {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: width <= parseFloat(/max-width:\s*([\d.]+)px/.exec(query)?.[1] ?? '0'),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  }

  async function edit() {
    click('Edit group');
    backend.expectOne(`${url}/${summary.id}`).flush(detail);
    await fixture.whenStable();
  }

  afterEach(() => {
    backend.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('loads the first page without fetching details and retries a failed request', async () => {
    start();
    expect(root.querySelector('[aria-busy=true]')).not.toBeNull();
    const request = list();
    expect(request.request.params.get('pageSize')).toBe('25');
    request.flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    click('Try again');
    list().flush({ ...page, items: [], totalCount: 0 });
    await fixture.whenStable();
    expect(root.textContent).toContain('No email groups yet');
  });

  it('loads a new page, debounces search and resets to the first page', async () => {
    start();
    list().flush({ ...page, totalCount: 26 });
    await fixture.whenStable();
    click('Next');
    const next = list();
    expect(next.request.params.get('page')).toBe('2');
    next.flush({ ...page, page: 2, totalCount: 26 });
    await fixture.whenStable();
    type('input[type=search]', 'Do');
    type('input[type=search]', 'Dora');
    await vi.waitFor(() => {
      TestBed.tick();
      const req = list();
      expect(req.request.params.get('search')).toBe('Dora');
      expect(req.request.params.get('page')).toBe('1');
      req.flush({ ...page, items: [], totalCount: 0 });
    });
    await fixture.whenStable();
    expect(root.textContent).toContain('No groups found');
    click('Show all groups');
    expect(root.textContent).not.toContain('No email groups yet');
    expect(root.querySelector('[aria-busy=true]')).not.toBeNull();
    list().flush(page);
    await fixture.whenStable();
    expect(root.textContent).toContain('Board members');
  });

  it('ignores stale detail reads and only allows viewing in the new team', async () => {
    await render();
    click('Board');
    const pending = backend.expectOne(`${url}/${summary.id}`);
    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    list(other).flush(page);
    if (!pending.cancelled) {
      pending.flush(detail);
    }
    await fixture.whenStable();
    expect(root.querySelector('dialog,app-group-actions')).toBeNull();
    expect(root.textContent).not.toContain('New group');
    click('Board');
    backend.expectOne(`${other}/${summary.id}`).flush(detail);
    await fixture.whenStable();
    expect(root.textContent).toContain('Ada Brown');
    expect(root.textContent).toContain('guest@external.org');
    expect(root.querySelector('dialog input')).toBeNull();
    expect(root.textContent).not.toContain('Edit group');
  });

  it('uses phone cards and allows opening a group from them', async () => {
    matchWidth(400);
    await render();
    expect(root.querySelector('.mcard')?.textContent).toContain('Board');
    expect(root.querySelector('.mcard')?.textContent).toContain('Updated Nov 1, 2026');
    expect(root.querySelector('table')).toBeNull();
    click('Board');
    backend.expectOne(`${url}/${summary.id}`).flush(detail);
    await fixture.whenStable();
    expect(root.textContent).toContain('Last updated');
  });

  it('validates, pastes, adds with Enter and sends only addresses once', async () => {
    await render();
    click('New group');
    click('Create group');
    expect(root.textContent).toContain('Enter a group name');
    expect(root.textContent).toContain('Add at least one');
    type('#group-name', '  New board  ');
    const field = type('#group-address', 'one@example.org');
    field.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    TestBed.tick();
    const pasted = paste('one@example.org\nTwo@external.org,broken');
    expect(pasted.defaultPrevented).toBe(true);
    expect(root.textContent).toContain('1 duplicate');
    expect(field.value).toBe('broken');
    click('Create group');
    backend.expectNone((r) => r.method === 'POST');
    expect(root.textContent).toContain('Check these addresses: broken.');
    type('#group-address', 'three@example.org');
    click('Create group');
    expect(button('Create group').disabled).toBe(true);
    const req = backend.expectOne({ method: 'POST', url });
    expect(req.request.body).toEqual({
      name: 'New board',
      description: null,
      members: [
        { address: 'one@example.org' },
        { address: 'two@external.org' },
        { address: 'three@example.org' },
      ],
    });
    expect(req.request.headers.has('Idempotency-Key')).toBe(false);
    req.flush(detail, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => {
      TestBed.tick();
      list().flush(page);
    });
    await fixture.whenStable();
    expect(root.querySelector('dialog')).toBeNull();
    expect(TestBed.inject(ToastStore).toasts()[0].message).toContain('created');
  });

  it('uses directory suggestions with the keyboard and confirms unsaved edits', async () => {
    await render();
    click('New group');
    const field = type('#group-address', 'Ada');
    await vi.waitFor(() =>
      backend
        .expectOne((r) => r.url === '/api/users/directory')
        .flush([{ fullName: 'Ada Brown', email: 'ada@example.org' }]),
    );
    await fixture.whenStable();
    for (const key of ['ArrowDown', 'Enter']) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      TestBed.tick();
    }
    expect(field.value).toBe('');
    expect(root.querySelector('.list-group')?.textContent).toContain('Ada Brown');
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    click('Cancel');
    expect(root.querySelector('dialog')).not.toBeNull();
    confirm.mockReturnValue(true);
    click('Cancel');
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('preserves edits on conflict and reloads the latest version on request', async () => {
    await render();
    await edit();
    click('Remove ada@example.org');
    click('Save changes');
    const req = backend.expectOne({ url: `${url}/${summary.id}`, method: 'PUT' });
    expect(req.request.body).toEqual({
      version: detail.version,
      name: 'Board',
      description: 'Board members',
      members: [{ address: 'guest@external.org' }],
    });
    req.flush({ detail: 'Changed by another request' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() =>
      backend.expectOne(`${url}/${summary.id}`).flush({ ...detail, version: 'new-version' }),
    );
    await vi.waitFor(() => expect(root.textContent).toContain('Changed by another request'));
    expect(root.textContent).not.toContain('Ada Brown');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('Reload group');
    backend.expectOne(`${url}/${summary.id}`).flush({ ...detail, version: 'new-version' });
    await fixture.whenStable();
    expect(root.textContent).toContain('Ada Brown');
    click('Remove all');
    click('Save changes');
    expect(root.textContent).toContain('Add at least one');
    type('#group-address', 'other@example.org');
    click('Add');
    click('Save changes');
    const retry = backend.expectOne({ url: `${url}/${summary.id}`, method: 'PUT' });
    expect(retry.request.body.version).toBe('new-version');
    retry.flush(detail);
    await vi.waitFor(() => {
      TestBed.tick();
      list().flush(page);
    });
    await fixture.whenStable();
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('requires confirmation before deleting, then returns to the previous page', async () => {
    start();
    list().flush({ ...page, totalCount: 26 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, page: 2, totalCount: 26 });
    await fixture.whenStable();
    click('Delete');
    click('Cancel');
    backend.expectNone((r) => r.method === 'DELETE');
    click('Delete');
    click('Delete group');
    backend
      .expectOne({ url: `${url}/${summary.id}`, method: 'DELETE' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => {
      TestBed.tick();
      const req = list();
      expect(req.request.params.get('page')).toBe('1');
      req.flush(page);
    });
    await fixture.whenStable();
    expect(root.querySelector('dialog')).toBeNull();
  });

  it('keeps a new group on a name conflict so the user can correct it', async () => {
    await render();
    click('New group');
    type('#group-name', 'Board');
    type('#group-address', 'guest@outside.org');
    click('Add');
    click('Create group');
    backend
      .expectOne({ method: 'POST', url })
      .flush({ detail: 'Name taken' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => expect(root.textContent).toContain('Name taken'));
    expect(root.textContent).toContain('guest@outside.org');
    expect(root.textContent).not.toContain('Reload group');
    expect(button('Create group').disabled).toBe(false);
  });

  it('keeps the edits and offers no reload when the new name is taken', async () => {
    await render();
    await edit();
    type('#group-name', 'Clients');
    click('Save changes');
    backend
      .expectOne({ method: 'PUT', url: `${url}/${summary.id}` })
      .flush({ detail: 'Name taken' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() => backend.expectOne(`${url}/${summary.id}`).flush(detail));
    await vi.waitFor(() => expect(root.textContent).toContain('Name taken'));
    expect(root.textContent).not.toContain('Reload group');
    expect(root.querySelector<HTMLInputElement>('#group-name')!.value).toBe('Clients');
  });

  it('leaves a bad address and text typed before a paste in the field', async () => {
    await render();
    click('New group');
    const field = type('#group-address', 'ana@');
    click('Add');
    expect(field.value).toBe('ana@');
    expect(root.textContent).toContain('Check these addresses: ana@.');
    paste('one@example.org, two@example.org');
    expect(field.value).toBe('ana@');
    expect(root.textContent).toContain('In this group · 2 people');
    paste('three@example.org, broken');
    expect(field.value).toBe('ana@, broken');
    expect(root.textContent).toContain('In this group · 3 people');
  });

  it('keeps a picked person who does not fit in the field', async () => {
    await render();
    click('New group');
    paste(Array.from({ length: 500 }, (_, i) => `user${i}@example.org`).join('\n'));
    const field = type('#group-address', 'Ada');
    await vi.waitFor(() =>
      backend
        .expectOne((r) => r.url === '/api/users/directory')
        .flush([{ fullName: 'Ada Brown', email: 'ada@example.org' }]),
    );
    await fixture.whenStable();
    for (const key of ['ArrowDown', 'Enter']) {
      field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      TestBed.tick();
    }
    expect(field.value).toBe('ada@example.org');
    expect(root.textContent).toContain('Groups hold up to 500 people');
  });

  it('stays open with the edits when the browser forces it closed and discarding is refused', async () => {
    await render();
    await edit();
    type('#group-name', 'Clients');
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const dialog = root.querySelector('dialog')!;
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    await fixture.whenStable();
    expect(dialog.isConnected && dialog.hasAttribute('open')).toBe(true);
    expect(root.querySelector<HTMLInputElement>('#group-name')!.value).toBe('Clients');
  });

  it('keeps an address over the limit instead of saving without it', async () => {
    await render();
    click('New group');
    type('#group-name', 'Everyone');
    paste(Array.from({ length: 500 }, (_, i) => `user${i}@example.org`).join('\n'));
    const field = type('#group-address', 'late@example.org');
    click('Create group');
    backend.expectNone((r) => r.method === 'POST');
    expect(field.value).toBe('late@example.org');
    expect(root.textContent).toContain('Groups hold up to 500 people');
  });

  it('moves focus to the name when a viewed group is edited, without loading it again', async () => {
    await render();
    click('Board');
    backend.expectOne(`${url}/${summary.id}`).flush(detail);
    await fixture.whenStable();
    document.body.append(root);
    root.querySelector<HTMLButtonElement>('dialog .btn-primary')!.click();
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('group-name');
  });

  it('keeps the delete dialog open with the reason when deleting fails', async () => {
    await render();
    click('Delete');
    click('Delete group');
    backend
      .expectOne({ url: `${url}/${summary.id}`, method: 'DELETE' })
      .flush({ detail: 'Not now' }, { status: 409, statusText: 'Conflict' });
    await vi.waitFor(() =>
      expect(root.querySelector('dialog [role=alert]')?.textContent).toContain('Not now'),
    );
    expect(button('Delete group').disabled).toBe(false);
  });

  it('keeps the page and its pager on screen while the next page loads', async () => {
    start();
    list().flush({ ...page, totalCount: 51 });
    await fixture.whenStable();
    const next = button('Next');
    click('Next');
    expect(root.querySelector('table')?.getAttribute('aria-busy')).toBe('true');
    expect(root.textContent).toContain('Board members');
    expect(button('Next')).toBe(next);
    list().flush({ ...page, page: 2, totalCount: 51 });
    await fixture.whenStable();
    expect(button('Next')).toBe(next);
    expect(root.querySelector('table')?.hasAttribute('aria-busy')).toBe(false);
  });

  it('keeps the pager focusable on the last page without going past it', async () => {
    start();
    list().flush({ ...page, totalCount: 26 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, page: 2, totalCount: 26 });
    await fixture.whenStable();
    expect(button('Next').disabled).toBe(false);
    expect(button('Next').getAttribute('aria-disabled')).toBe('true');
    click('Next');
    backend.expectNone((r) => r.params.get('page') === '3');
  });

  it('ignores the pager while a search loads, because it still counts the previous results', async () => {
    start();
    list().flush({ ...page, totalCount: 51 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, page: 2, totalCount: 51 });
    await fixture.whenStable();
    type('input[type=search]', 'Board');
    const search = await vi.waitFor(() => {
      TestBed.tick();
      return list();
    });
    click('Next');
    backend.expectNone((r) => r.url === url);
    expect(search.cancelled).toBe(false);
    search.flush(page);
    await fixture.whenStable();
    expect(root.textContent).toContain('Board members');
  });

  it.each([
    {
      change: 'creating',
      method: 'POST',
      act: () => {
        click('New group');
        type('#group-name', 'Clients');
        type('#group-address', 'one@example.org');
        click('Create group');
      },
    },
    {
      change: 'updating',
      method: 'PUT',
      act: async () => {
        click('Edit group');
        backend.expectOne(`${url}/${summary.id}`).flush(detail);
        await vi.waitFor(() => {
          TestBed.tick();
          expect(root.querySelector('#group-name')).not.toBeNull();
        });
        click('Save changes');
      },
    },
    {
      change: 'deleting',
      method: 'DELETE',
      act: () => {
        click('Delete');
        click('Delete group');
      },
    },
  ])(
    'loads the list again after $change while a page is still loading',
    async ({ method, act }) => {
      start();
      list().flush({ ...page, totalCount: 51 });
      await fixture.whenStable();
      click('Next');
      const outdated = list();
      await act();
      backend.expectOne((r) => r.method === method).flush(detail);
      const refreshed = await vi.waitFor(() => {
        TestBed.tick();
        return list();
      });
      expect(outdated.cancelled).toBe(true);
      expect(refreshed.request.params.get('page')).toBe('2');
      refreshed.flush({ ...page, page: 2, totalCount: 51 });
      await fixture.whenStable();
      expect(root.querySelector('dialog')).toBeNull();
    },
  );

  it('goes back one page when the last group shown is deleted while that page is loading', async () => {
    start();
    list().flush({ ...page, totalCount: 51 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, page: 2, totalCount: 51 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, page: 3, totalCount: 51 });
    await fixture.whenStable();
    click('Previous');
    const outdated = list();
    click('Delete');
    click('Delete group');
    backend.expectOne((r) => r.method === 'DELETE').flush(null);
    const refreshed = await vi.waitFor(() => {
      TestBed.tick();
      return list();
    });
    expect(outdated.cancelled).toBe(true);
    expect(refreshed.request.params.get('page')).toBe('2');
    refreshed.flush({ ...page, page: 2, totalCount: 50 });
    await fixture.whenStable();
  });

  it('does not load a last page that the deletion just emptied', async () => {
    start();
    list().flush({ ...page, totalCount: 51 });
    await fixture.whenStable();
    click('Next');
    list().flush({ ...page, items: [summary, { ...summary, id: 'g2' }], page: 2, totalCount: 51 });
    await fixture.whenStable();
    click('Next');
    list();
    click('Delete');
    click('Delete group');
    backend.expectOne((r) => r.method === 'DELETE').flush(null);
    const refreshed = await vi.waitFor(() => {
      TestBed.tick();
      return list();
    });
    expect(refreshed.request.params.get('page')).toBe('2');
    refreshed.flush({ ...page, page: 2, totalCount: 50 });
    await fixture.whenStable();
  });

  it('stays on the first page of a new search when the last group of an old page is deleted', async () => {
    start();
    list().flush({ ...page, page: 3, totalCount: 51 });
    await fixture.whenStable();
    type('input[type=search]', 'Board');
    await vi.waitFor(() => {
      TestBed.tick();
      return list();
    });
    click('Delete');
    click('Delete group');
    backend.expectOne((r) => r.method === 'DELETE').flush(null);
    const refreshed = await vi.waitFor(() => {
      TestBed.tick();
      return list();
    });
    expect(refreshed.request.params.get('page')).toBe('1');
    refreshed.flush(page);
    await fixture.whenStable();
  });

  it('never shows one team the groups of another while loading', async () => {
    await render();
    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    expect(root.textContent).not.toContain('Board members');
    list(other).flush({ ...page, items: [], totalCount: 0 });
    await fixture.whenStable();
    expect(root.textContent).toContain('No email groups yet');
  });

  it('offers a new group from the empty state', async () => {
    start();
    list().flush({ ...page, items: [], totalCount: 0 });
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('app-empty-state button')!.click();
    TestBed.tick();
    expect(root.querySelector('dialog')?.textContent).toContain('New email group');
  });

  it('shows who made a group, when it changed and its first people', async () => {
    start();
    list().flush({ ...page, items: [{ ...summary, dateModified: '2026-12-05T12:00:00Z' }] });
    await fixture.whenStable();
    const row = root.querySelector('tbody tr')!;
    expect(row.textContent).toContain('Maria Lopez');
    expect(row.textContent).toContain('Dec 5, 2026');
    expect(row.textContent).toContain('2 people');
    expect(row.querySelectorAll('.avatar-person')).toHaveLength(2);
  });

  it('moves the creator to a details row on tablets', async () => {
    matchWidth(800);
    await render();
    expect(root.textContent).not.toContain('Maria Lopez');
    click('Show more about Board');
    expect(root.querySelector('.row-expand')?.textContent).toContain('Maria Lopez');
  });

  it('resets the visible search and pending debounce on a team switch', async () => {
    await render();
    const search = type('input[type=search]', 'Board');
    TestBed.inject(SessionStore).selectTeam(hrTeam.id);
    TestBed.tick();
    expect(search.value).toBe('');
    const request = list(other);
    expect(request.request.params.has('search')).toBe(false);
    request.flush(page);
    await fixture.whenStable();
  });

  it('shows an indexed validation error beside its address even after another member is removed', async () => {
    await render();
    await edit();
    click('Save changes');
    backend.expectOne({ method: 'PUT', url: `${url}/${summary.id}` }).flush(
      {
        errors: { 'Members[1].Address': ['Check this address.'] },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await vi.waitFor(() =>
      expect(root.querySelector('.list-group-item:last-child')?.textContent).toContain(
        'Check this address.',
      ),
    );
    click('Remove ada@example.org');
    expect(root.querySelector('.list-group-item')?.textContent).toContain('Check this address.');
  });
});
