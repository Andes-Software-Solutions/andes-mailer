import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { stubTextLayout } from '@testing/text-layout';
import { RichTextEditor } from './rich-text-editor';

@Component({
  imports: [FormField, RichTextEditor],
  template: `<app-rich-text-editor label="Signature" [formField]="form.signature" />`,
})
class Host {
  readonly locked = signal(false);
  readonly frozen = signal(false);
  readonly model = signal({ signature: '<p><strong>Sales</strong></p>' });
  readonly form = form(this.model, (path) => {
    disabled(path.signature, { when: () => this.locked() });
    readonly(path.signature, { when: () => this.frozen() });
  });
}

describe('RichTextEditor', () => {
  let fixture: ComponentFixture<Host>;

  async function render(): Promise<HTMLElement> {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    return fixture.nativeElement as HTMLElement;
  }

  function doc(element: HTMLElement): HTMLElement {
    return element.querySelector<HTMLElement>('.rte-doc')!;
  }

  it('shows the field value as a labelled editable document', async () => {
    const element = await render();

    expect(doc(element).innerHTML).toContain('<strong>Sales</strong>');
    expect(doc(element).getAttribute('aria-label')).toBe('Signature');
    expect(doc(element).getAttribute('contenteditable')).toBe('true');
  });

  it('replaces the document when the value changes from outside, as Discard does', async () => {
    const element = await render();

    fixture.componentInstance.model.set({ signature: '<p>Support</p>' });
    await fixture.whenStable();

    expect(doc(element).textContent).toBe('Support');
  });

  it('writes what is typed back to the field', async () => {
    const element = await render();
    const paragraph = doc(element).querySelector('p')!;

    paragraph.textContent = 'Sales team';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();

    expect(fixture.componentInstance.model().signature).toContain('Sales team');
  });

  it('stops editing and formatting while the field is disabled', async () => {
    const element = await render();

    fixture.componentInstance.locked.set(true);
    await fixture.whenStable();

    expect(doc(element).getAttribute('contenteditable')).toBe('false');
    expect(element.querySelector<HTMLButtonElement>('button[aria-label="Bold"]')!.disabled).toBe(
      true,
    );
  });

  it('keeps an open link box from changing the value while the field is read-only', async () => {
    const element = await render();
    element.querySelector<HTMLButtonElement>('button[aria-label="Insert link"]')!.click();
    await fixture.whenStable();

    fixture.componentInstance.frozen.set(true);
    await fixture.whenStable();

    const apply = [...element.querySelectorAll<HTMLButtonElement>('.rte-link button')].find(
      (button) => button.textContent?.trim() === 'Apply',
    );
    expect(apply?.disabled).toBe(true);
  });
});

describe('RichTextEditor with the full toolbar', () => {
  @Component({
    imports: [FormField, RichTextEditor],
    template: `<app-rich-text-editor
      label="Message"
      toolbar="full"
      placeholder="Write here"
      [formField]="form.body"
    />`,
  })
  class FullHost {
    readonly model = signal({ body: '' });
    readonly frozen = signal(false);
    readonly form = form(this.model, (path) => readonly(path.body, { when: () => this.frozen() }));
  }

  beforeAll(stubTextLayout);

  async function render(body: string) {
    const fixture = TestBed.createComponent(FullHost);
    fixture.componentInstance.model.set({ body });
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    return {
      fixture,
      element,
      button: (label: string) =>
        element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!,
    };
  }

  it('formats the text and marks the buttons in use', async () => {
    const { fixture, button } = await render('<p>Hello</p>');

    button('Heading 1').click();
    button('Align center').click();
    await fixture.whenStable();

    expect(fixture.componentInstance.model().body).toBe(
      '<h1 style="text-align: center;">Hello</h1>',
    );
    expect(button('Heading 1').getAttribute('aria-pressed')).toBe('true');
    expect(button('Align center').getAttribute('aria-pressed')).toBe('true');

    button('Undo').click();
    button('Undo').click();
    await fixture.whenStable();
    expect(fixture.componentInstance.model().body).toBe('<p>Hello</p>');
    expect(button('Undo').disabled).toBe(true);
  });

  it('does not change a message that ends in a list just by being used', async () => {
    const stored = '<p>Bring:</p><ul><li><p>Badge</p></li></ul>';
    const { fixture, element } = await render(stored);
    document.body.append(element);

    fixture.debugElement.query(By.directive(RichTextEditor)).componentInstance.focus();
    await fixture.whenStable();

    expect(fixture.componentInstance.model().body).toBe(stored);
    expect(element.querySelector('.rte-doc')!.lastElementChild!.tagName).toBe('UL');
    element.remove();
  });

  it('leaves stored HTML as it is when the field turns read-only and back', async () => {
    // As the API writes it; TipTap would add a semicolon.
    const stored = '<p style="text-align: center">Hello</p>';
    const { fixture } = await render(stored);

    for (const frozen of [true, false]) {
      fixture.componentInstance.frozen.set(frozen);
      await fixture.whenStable();
      expect(fixture.componentInstance.model().body).toBe(stored);
    }
  });

  it('keeps the formatting of stored HTML', async () => {
    const { element } = await render('<h2 style="text-align: right">Hi</h2><hr><p><s>old</s></p>');
    const doc = element.querySelector('.rte-doc')!;

    expect(doc.querySelector('h2')!.style.textAlign).toBe('right');
    expect(doc.querySelector('hr')).not.toBeNull();
    expect(doc.querySelector('s')).not.toBeNull();
  });

  it('keeps heading levels the toolbar does not offer', async () => {
    const { fixture, element } = await render('<h4>Four</h4><h5>Five</h5><h6>Six</h6><p>Text</p>');
    const last = element.querySelector('.rte-doc p')!;

    last.textContent = 'Edited';
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();

    expect(fixture.componentInstance.model().body).toBe(
      '<h4>Four</h4><h5>Five</h5><h6>Six</h6><p>Edited</p>',
    );
  });

  it('is one Tab stop, with the arrow keys moving between its buttons', async () => {
    const { fixture, element, button } = await render('<p>Hello</p>');
    const stops = () =>
      [...element.querySelectorAll('.rte-toolbar button[tabindex="0"]')].map((stop) =>
        stop.getAttribute('aria-label'),
      );
    document.body.append(element);
    // Undo and Redo have nothing to do yet, so the first usable button is the stop.
    expect(stops()).toEqual(['Heading 1']);

    button('Heading 1').focus();
    button('Heading 1').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    await fixture.whenStable();

    expect(document.activeElement).toBe(button('Heading 2'));
    expect(stops()).toEqual(['Heading 2']);
  });

  it('shows the placeholder only while the document is empty', async () => {
    const { fixture, element } = await render('');
    expect(element.querySelector('.rte-placeholder')?.textContent).toBe('Write here');

    fixture.componentInstance.model.set({ body: '<p>Hello</p>' });
    await fixture.whenStable();
    expect(element.querySelector('.rte-placeholder')).toBeNull();
  });
});
