import { NavigationBehaviorOptions, Router } from '@angular/router';

/** What the editor tells the page it opens next. */
export interface TemplateState {
  /** The template that was just created, for the list to point out. */
  readonly createdId?: string;
  /** Files that could not be attached to a template that was just created. */
  readonly attachProblems?: readonly string[];
}

export function withTemplateState(state: TemplateState): NavigationBehaviorOptions {
  return { state: { template: state } };
}

/**
 * Call it while the page is constructed. It reads the navigation under way rather than the history
 * entry, so reloading or coming back to the page doesn't repeat the message.
 */
export function readTemplateState(router: Router): TemplateState {
  return (
    (router.currentNavigation()?.extras.state?.['template'] as TemplateState | undefined) ?? {}
  );
}
