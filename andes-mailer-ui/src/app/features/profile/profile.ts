import { Component, computed, inject } from '@angular/core';
import { CurrentUserTeam } from '@core/api/current-user.model';
import { SessionStore } from '@core/auth/session-store';
import { RoleBadge, roleBadge } from '@core/layout/role-badge';
import { themeOptions } from '@core/theme/theme-options';
import { Theme, ThemePreference } from '@core/theme/theme-preference';
import { ThemeStore } from '@core/theme/theme-store';
import { initials } from '@shared/formatting/initials';
import { TeamAvatar } from '@shared/team-avatar/team-avatar';

interface TeamRow {
  readonly team: CurrentUserTeam;
  readonly badge: RoleBadge | null;
  readonly canSend: boolean;
}

/** The themes each choice's preview shows, side by side. */
const PREVIEWS: Readonly<Record<ThemePreference, readonly Theme[]>> = {
  light: ['light'],
  dark: ['dark'],
  system: ['light', 'dark'],
};

/** Who the person is, their teams and what they may do in each, and their theme. */
@Component({
  selector: 'app-profile',
  imports: [TeamAvatar],
  styleUrl: './profile.scss',
  templateUrl: './profile.html',
  host: { class: 'd-flex flex-column gap-4' },
})
export class Profile {
  private readonly _session = inject(SessionStore);
  protected readonly theme = inject(ThemeStore);

  protected readonly themeOptions = themeOptions;
  protected readonly previews = PREVIEWS;

  protected readonly name = computed(() => this._session.user()?.name ?? '');
  protected readonly email = computed(() => this._session.user()?.email ?? '');
  protected readonly initials = computed(() => initials(this.name()));

  protected readonly teams = computed<readonly TeamRow[]>(() =>
    this._session.teams().map((team) => ({
      team,
      badge: roleBadge(team.role, this._session.isAdministrator()),
      canSend: team.permissions.includes('SendTeamEmails'),
    })),
  );

  protected setTheme(preference: ThemePreference): void {
    this.theme.setPreference(preference);
  }
}
