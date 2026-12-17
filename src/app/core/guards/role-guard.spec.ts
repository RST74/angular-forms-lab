import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { Auth } from '../services/auth';
import { allowRoles } from './role-guard';

describe('editor access', () => {
  for (const [role, expected] of [
    [null, '/login'],
    ['user', '/account'],
    ['admin', true],
  ] as const) {
    it(`handles ${role ?? 'guest'}`, async () => {
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          {
            provide: Auth,
            useValue: { session: () => of(role ? { email: 'person@example.com', role } : null) },
          },
        ],
      });
      const result = await firstValueFrom(
        TestBed.runInInjectionContext(() => allowRoles('admin')()),
      );
      expect(result === true ? true : TestBed.inject(Router).serializeUrl(result)).toBe(expected);
    });
  }
});
