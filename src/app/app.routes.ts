import { allowRoles } from './core/guards/role-guard';
import { Routes } from '@angular/router';

const authPage = () => import('./pages/auth/auth-page').then((m) => m.AuthPage);
export const routes: Routes = [
  { path: 'login', loadComponent: authPage },
  { path: 'register', loadComponent: authPage },
  {
    path: 'account',
    canActivate: [allowRoles('user', 'admin')],
    loadComponent: () => import('./pages/account/account-page').then((m) => m.AccountPage),
  },
  { path: '', pathMatch: 'full', redirectTo: 'account' },
  {
    path: 'reactive',
    canActivate: [allowRoles('admin')],
    loadComponent: () =>
      import('./pages/reactive-page/reactive-users-page').then((m) => m.ReactiveUsersPage),
  },
  {
    path: 'signals',
    canActivate: [allowRoles('admin')],
    loadComponent: () =>
      import('./pages/signals-page/signal-users-page').then((m) => m.SignalUsersPage),
  },
  { path: '**', redirectTo: 'account' },
];
