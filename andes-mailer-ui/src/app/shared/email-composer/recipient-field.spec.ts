import { Component, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmailSuggestion } from '@shared/email-autocomplete/email-autocomplete';
import { Observable, Subject, of } from 'rxjs';
import { RecipientField } from './recipient-field';

@Component({
  imports: [RecipientField],
  template: `<app-recipient-field
    label="To"
    inputId="to"
    [(value)]="value"
    [others]="['cc@example.org']"
    [suggest]="suggest"
    [expandGroup]="expand"
  />`,
})
class Host {
  readonly value = signal<readonly string[]>(['ada@example.org']);
  readonly field = viewChild.required(RecipientField);
  readonly lookups: Subject<readonly string[]>[] = [];
  readonly suggest = (): Observable<readonly EmailSuggestion[]> =>
    of([{ email: '', label: 'Marketing', group: { id: 'g1', memberCount: 2 } }]);
  readonly expand = (): Observable<readonly string[]> => {
    const lookup = new Subject<readonly string[]>();
    this.lookups.push(lookup);

    return lookup;
  };
}

describe('RecipientField', () => {
  let fixture: ComponentFixture<Host>;
  let root: HTMLElement;
  let input: HTMLInputElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    root = fixture.nativeElement;
    await fixture.whenStable();
    input = root.querySelector('input')!;
  });

  async function type(text: string) {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
  }

  async function press(key: string) {
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  }

  it('adds an address on Enter and on leaving the field', async () => {
    await type('Bob@example.org');
    expect(fixture.componentInstance.field().unfinished()).toBe(true);
    await press('Enter');
    await type('eve@example.org');
    input.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toEqual([
      'ada@example.org',
      'bob@example.org',
      'eve@example.org',
    ]);
    expect(input.value).toBe('');
    expect(fixture.componentInstance.field().unfinished()).toBe(false);
  });

  it('scrolls a long list to what was just added', async () => {
    const list = root.querySelector<HTMLElement>('.added')!;
    // jsdom lays nothing out.
    Object.defineProperty(list, 'scrollHeight', { value: 500 });

    await type('bob@example.org');
    await press('Enter');

    expect(list.scrollTop).toBe(500);
  });

  it('takes a pasted list, skipping addresses on any line and keeping bad ones to fix', async () => {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
      value: { getData: () => 'new@example.org\r\nCC@example.org; ada@example.org, nope' },
    });
    input.dispatchEvent(event);
    await fixture.whenStable();

    expect(event.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.value()).toEqual(['ada@example.org', 'new@example.org']);
    expect(input.value).toBe('nope');
    expect(root.textContent).toContain('Skipped 2 duplicates.');
  });

  it('copies in the addresses of a picked group', async () => {
    await type('mark');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await fixture.whenStable();
    root
      .querySelector('[role=option]')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(root.textContent).toContain('Adding Marketing…');
    expect(fixture.componentInstance.field().unfinished()).toBe(true);

    fixture.componentInstance.lookups[0].next(['ada@example.org', 'mia@example.org']);
    await fixture.whenStable();

    expect(fixture.componentInstance.value()).toEqual(['ada@example.org', 'mia@example.org']);
    expect(fixture.componentInstance.field().unfinished()).toBe(false);
  });

  it('stays unfinished until every picked group has answered', async () => {
    const host = fixture.componentInstance;
    for (let picks = 0; picks < 2; picks++) {
      await type('mark');
      await new Promise((resolve) => setTimeout(resolve, 350));
      await fixture.whenStable();
      await press('ArrowDown');
      await press('Enter');
    }
    expect(host.lookups).toHaveLength(2);

    host.lookups[0].next(['mia@example.org']);
    await fixture.whenStable();
    expect(host.field().unfinished()).toBe(true);
    expect(root.textContent).toContain('Adding Marketing…');

    host.lookups[1].next(['leo@example.org']);
    await fixture.whenStable();
    expect(host.field().unfinished()).toBe(false);
    expect(host.value()).toEqual(['ada@example.org', 'mia@example.org', 'leo@example.org']);
  });

  it('keeps saying that a group failed when another one arrives after it', async () => {
    const host = fixture.componentInstance;
    for (let picks = 0; picks < 2; picks++) {
      await type('mark');
      await new Promise((resolve) => setTimeout(resolve, 350));
      await fixture.whenStable();
      await press('ArrowDown');
      await press('Enter');
    }

    host.lookups[0].error(new Error('down'));
    host.lookups[1].next(['leo@example.org']);
    await fixture.whenStable();

    expect(root.textContent).toContain("We couldn't add Marketing. Try again.");
    expect(host.value()).toEqual(['ada@example.org', 'leo@example.org']);
  });

  it('says when a group could not be added', async () => {
    await type('mark');
    await new Promise((resolve) => setTimeout(resolve, 350));
    await fixture.whenStable();
    await press('ArrowDown');
    await press('Enter');
    fixture.componentInstance.lookups[0].error(new Error('down'));
    await fixture.whenStable();

    expect(root.textContent).toContain("We couldn't add Marketing. Try again.");
    expect(fixture.componentInstance.value()).toEqual(['ada@example.org']);
  });

  it('removes the last address with Backspace, only while nothing is typed', async () => {
    await type('b');
    await press('Backspace');
    expect(fixture.componentInstance.value()).toHaveLength(1);

    await type('');
    await press('Backspace');
    expect(fixture.componentInstance.value()).toHaveLength(0);
  });
});
