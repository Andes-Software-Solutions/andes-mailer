import { Service, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CurrentUserTeam } from '@core/api/current-user.model';
import { SessionStore } from '@core/auth/session-store';
import { ToastAction, ToastStore } from '@core/feedback/toast-store';
import { routePaths } from '@core/navigation/route-paths';

/** The Open button of a toast about a template, which can only be opened in its own team. */
@Service()
export class TemplateLink {
  private readonly _router = inject(Router);
  private readonly _session = inject(SessionStore);
  private readonly _toasts = inject(ToastStore);

  /** Returns `undefined` when the person already works in another team. */
  openAction(team: CurrentUserTeam | null, templateId: string): ToastAction | undefined {
    if (!team || !this.isActive(team)) {
      return undefined;
    }

    return {
      label: 'Open',
      run: () => {
        // The toast stays on screen through a team switch.
        if (this.isActive(team)) {
          void this._router.navigate([`/${routePaths.templates}`, templateId]);
        } else {
          this._toasts.show({
            tone: 'error',
            message: `Switch to ${team.name} to open this template.`,
          });
        }
      },
    };
  }

  private isActive(team: CurrentUserTeam): boolean {
    return this._session.activeTeam()?.id === team.id;
  }
}
