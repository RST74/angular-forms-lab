import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { AccountRole, Auth } from '../services/auth';

export function allowRoles(...roles: AccountRole[]) {
  return () => {
    const router = inject(Router);
    return inject(Auth)
      .session()
      .pipe(
        map((account) => {
          if (!account) return router.parseUrl('/login');
          return roles.includes(account.role) || router.parseUrl('/account');
        }),
      );
  };
}
