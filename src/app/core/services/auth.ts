import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export type AccountRole = 'user' | 'admin';
export interface Account {
  email: string;
  role: AccountRole;
}
export const authUrl = environment.apiUrl + '/auth';

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly current$$ = signal<Account | null>(null);
  readonly account$$ = this.current$$.asReadonly();

  session() {
    return this.http
      .get<Account | null>(authUrl + '/session')
      .pipe(tap((account) => this.current$$.set(account)));
  }
  authenticate(action: 'login' | 'register', credentials: { email: string; password: string }) {
    return this.http
      .post<Account>(authUrl + '/' + action, credentials)
      .pipe(tap((account) => this.current$$.set(account)));
  }
  logout() {
    return this.http.post(authUrl + '/logout', {}).pipe(tap(() => this.current$$.set(null)));
  }
}
