import { Component, inject } from '@angular/core';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-account-page',
  template: `<h1>Мой аккаунт</h1>
    @if (auth.account$$(); as account) {
      <p>{{ account.email }}</p>
      <p>Роль: {{ account.role === 'admin' ? 'Администратор' : 'Пользователь' }}</p>
    }`,
})
export class AccountPage {
  readonly auth = inject(Auth);
}
