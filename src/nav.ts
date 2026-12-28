// The screens in the app and how they're opened.

export type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'pick'; projectId: string; afterCreate?: boolean }
  | { name: 'project'; projectId: string }
  | { name: 'about' };

export interface Nav {
  push: (route: Route) => void;
  replace: (route: Route) => void;
  back: () => void;
  reset: (route: Route) => void;
}
