import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CurrentUser } from '@core/api/current-user.model';
import { ThemeStore } from '@core/theme/theme-store';
import {
  adminUser,
  memberUser,
  noTeamUser,
  provideSessionTesting,
  seedSession,
} from '@testing/session';
import { Profile } from './profile';

describe('Profile', () => {
  async function render(user: CurrentUser = memberUser): Promise<ComponentFixture<Profile>> {
    TestBed.configureTestingModule({ providers: provideSessionTesting() });
    seedSession(user);

    const fixture = TestBed.createComponent(Profile);
    await fixture.whenStable();

    return fixture;
  }

  function element(fixture: ComponentFixture<Profile>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function terms(fixture: ComponentFixture<Profile>): string[] {
    return [...element(fixture).querySelectorAll('dt')].map((term) => term.textContent.trim());
  }

  function teamRow(fixture: ComponentFixture<Profile>, name: string): string {
    const row = [...element(fixture).querySelectorAll('li')].find((item) =>
      item.textContent.includes(name),
    );

    return row?.textContent ?? '';
  }

  function radio(fixture: ComponentFixture<Profile>, value: string): HTMLInputElement {
    return element(fixture).querySelector<HTMLInputElement>(`input[value=${value}]`)!;
  }

  beforeEach(() => localStorage.clear());

  afterEach(() => localStorage.clear());

  it("shows the person's name and email", async () => {
    const fixture = await render();

    expect(terms(fixture)).toEqual(['Name', 'Email']);
    expect(element(fixture).querySelector('dl')?.textContent).toContain('Maria Lopez');
    expect(element(fixture).querySelector('dl')?.textContent).toContain('maria.lopez@example.com');
  });

  it('leaves the email out for an account without one', async () => {
    const fixture = await render({ ...memberUser, email: null });

    expect(terms(fixture)).toEqual(['Name']);
  });

  it('shows the role and what it allows in each team', async () => {
    const fixture = await render();

    expect(teamRow(fixture, 'HR Announcements')).toContain('Member');
    expect(teamRow(fixture, 'HR Announcements')).toContain('Can write drafts, not send');
    expect(teamRow(fixture, 'Corporate Communications')).toContain('Administrator');
    expect(teamRow(fixture, 'Corporate Communications')).toContain('Can send emails');
  });

  it('shows a global administrator as administrator of every team', async () => {
    const fixture = await render(adminUser);

    expect(teamRow(fixture, 'HR Announcements')).toContain('Administrator');
    expect(teamRow(fixture, 'HR Announcements')).toContain('Can send emails');
  });

  it('says so when the person has no team', async () => {
    const fixture = await render(noTeamUser);

    expect(element(fixture).querySelector('li')).toBeNull();
    expect(element(fixture).textContent).toContain("You're not on a team yet");
  });

  it('applies the theme a person picks', async () => {
    const fixture = await render();
    expect(radio(fixture, 'system').checked).toBe(true);

    radio(fixture, 'dark').click();
    await fixture.whenStable();

    expect(TestBed.inject(ThemeStore).preference()).toBe('dark');
    expect(radio(fixture, 'dark').checked).toBe(true);
  });

  it('follows a theme picked elsewhere', async () => {
    const fixture = await render();

    TestBed.inject(ThemeStore).setPreference('light');
    await fixture.whenStable();

    expect(radio(fixture, 'light').checked).toBe(true);
    expect(radio(fixture, 'system').checked).toBe(false);
  });
});
