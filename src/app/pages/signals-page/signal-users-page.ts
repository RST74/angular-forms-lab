import { Component, DestroyRef, effect, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  applyEach,
  applyWhen,
  email,
  form,
  FormField,
  pattern,
  required,
} from '@angular/forms/signals';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel, MatError } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { User, UserPayload } from '../../core/models/user';
import { UsersApi } from '../../core/services/users-api';

@Component({
  selector: 'app-signal-users-page',
  imports: [FormField, MatButton, MatFormField, MatLabel, MatError, MatInput],
  templateUrl: './signal-users-page.html',
  styleUrl: './signal-users-page.scss',
})
export class SignalUsersPage {
  private readonly usersApi = inject(UsersApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly usersResource = this.usersApi.usersResource();
  readonly selected$$ = linkedSignal<User | null>(() =>
    this.usersResource.hasValue() ? (this.usersResource.value()[0] ?? null) : null,
  );
  readonly saving$$ = signal(false);
  readonly message$$ = signal('');
  private readonly userModel$$ = signal<Omit<UserPayload, 'company'> & { company: string }>({
    name: '',
    email: '',
    role: 'employee',
    company: '',
    address: { city: '', street: '' },
    phones: [],
  });
  readonly form = form(this.userModel$$, (fields) => {
    required(fields.name);
    pattern(fields.name, /\S/);
    required(fields.email);
    email(fields.email);
    applyWhen(
      fields.company,
      ({ valueOf }) => valueOf(fields.role) === 'contractor',
      (company) => {
        required(company);
        pattern(company, /\S/);
      },
    );
    applyEach(fields.phones, (phone) => required(phone));
  });

  constructor() {
    effect(() => {
      const user = this.selected$$();
      if (user) this.resetForm(user);
    });
  }

  selectUser(user: User) {
    this.selected$$.set(user);
    this.message$$.set('');
  }

  resetForm(user: User) {
    const { name, email, role, company, address, phones } = user;
    this.form().reset({
      name,
      email,
      role,
      company: company ?? '',
      address: { ...address },
      phones: [...phones],
    });
  }

  addPhone() {
    this.form.phones().value.update((phones) => [...phones, '']);
    this.form.phones().markAsDirty();
  }

  removePhone(index: number) {
    this.form.phones().value.update((phones) => phones.filter((_, i) => i !== index));
    this.form.phones().markAsDirty();
  }

  save() {
    const user = this.selected$$();
    if (!user || this.saving$$()) return;
    if (this.form().invalid()) {
      this.form().markAsTouched();
      return;
    }
    this.saving$$.set(true);
    this.message$$.set('');
    this.usersApi
      .update(user.id, this.userModel$$())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.usersResource.update((users) =>
            users.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.selected$$.set(updated);
          this.saving$$.set(false);
          this.message$$.set('Изменения сохранены.');
        },
        error: () => {
          this.saving$$.set(false);
          this.message$$.set('Сохранение не удалось. Проверьте соединение и попробуйте ещё раз.');
        },
      });
  }
}
