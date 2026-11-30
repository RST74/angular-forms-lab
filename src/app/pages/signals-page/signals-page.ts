import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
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
import { catchError, of, startWith, Subject, switchMap, tap } from 'rxjs';
import { User, UserPayload } from '../../core/models/user';
import { UsersApi } from '../../core/services/users-api';

@Component({
  selector: 'app-signals-page',
  imports: [FormField, MatButton, MatFormField, MatLabel, MatError, MatInput],
  templateUrl: './signals-page.html',
  styleUrl: './signals-page.scss',
})
export class SignalUsersPage {
  private readonly usersApi = inject(UsersApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly selected$$ = signal<User | null>(null);
  readonly listState$$ = signal<'loading' | 'ready' | 'error'>('loading');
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

  private readonly reload$ = new Subject<void>();
  private readonly loadedUsers$$ = toSignal(
    this.reload$.pipe(
      startWith(undefined),
      switchMap(() => {
        this.listState$$.set('loading');
        return this.usersApi.getAll().pipe(
          tap((users) => {
            this.listState$$.set('ready');
            if (users.length) this.edit(users[0]);
          }),
          catchError(() => {
            this.listState$$.set('error');
            return of<User[]>([]);
          }),
        );
      }),
    ),
    { initialValue: [] as User[] },
  );
  readonly users$$ = linkedSignal(this.loadedUsers$$);

  load() {
    this.reload$.next();
  }

  edit(user: User) {
    this.selected$$.set(user);
    this.message$$.set('');
    const { id, ...payload } = user;
    this.form().reset(structuredClone({ ...payload, company: payload.company ?? '' }));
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
          this.users$$.update((users) =>
            users.map((item) => (item.id === updated.id ? updated : item)),
          );
          this.edit(updated);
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
