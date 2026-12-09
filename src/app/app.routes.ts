import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'reactive' },
  {
    path: 'reactive',
    loadComponent: () =>
      import('./pages/reactive-page/reactive-users-page').then((m) => m.ReactiveUsersPage),
  },
  {
    path: 'signals',
    loadComponent: () =>
      import('./pages/signals-page/signal-users-page').then((m) => m.SignalUsersPage),
  },
  { path: '**', redirectTo: 'reactive' },
];
