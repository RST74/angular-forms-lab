import { Component, DestroyRef, effect, inject, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel, MatError } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { User, UserRole } from '../../core/models/user';
import { UsersApi } from '../../core/services/users-api';

@Component({
  selector: 'app-reactive-users-page',
  imports: [ReactiveFormsModule, MatButton, MatFormField, MatLabel, MatError, MatInput],
  templateUrl: './reactive-users-page.html',
  styleUrl: './reactive-users-page.scss',
})
export class ReactiveUsersPage {
  private readonly usersApi = inject(UsersApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly users$$ = signal<User[]>([]);
  readonly selected$$ = linkedSignal<User | null>(() => this.users$$()[0] ?? null);
  readonly listState$$ = signal<'loading' | 'ready' | 'error'>('loading');
  readonly saving$$ = signal(false);
  readonly message$$ = signal('');
  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    email: ['', [Validators.required, Validators.email]],
    role: this.fb.control<UserRole>('employee'),
    company: [''],
    address: this.fb.group({ city: [''], street: [''] }),
    phones: this.fb.array<string>([]),
  });

  constructor() {
    this.form.controls.role.valueChanges.pipe(takeUntilDestroyed()).subscribe((role) => {
      const company = this.form.controls.company;
      company.setValidators(
        role === 'contractor' ? [Validators.required, Validators.pattern(/\S/)] : [],
      );
      company.updateValueAndValidity();
    });
    effect(() => {
      const user = this.selected$$();
      if (user) this.resetForm(user);
    });
    this.load();
  }

  load() {
    this.listState$$.set('loading');
    this.usersApi
      .getAll()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (users) => {
          this.users$$.set(users);
          this.listState$$.set('ready');
        },
        error: () => this.listState$$.set('error'),
      });
  }

  selectUser(user: User) {
    this.message$$.set('');
    this.selected$$.set(user);
  }

  resetForm(user: User) {
    const phones = this.form.controls.phones;
    phones.clear();
    for (const phone of user.phones) phones.push(this.fb.control(phone, Validators.required));
    this.form.reset({ ...user, company: user.company ?? '' });
  }

  addPhone() {
    this.form.controls.phones.push(this.fb.control('', Validators.required));
    this.form.markAsDirty();
  }

  removePhone(index: number) {
    this.form.controls.phones.removeAt(index);
    this.form.markAsDirty();
  }

  save() {
    const user = this.selected$$();
    if (!user || this.saving$$()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving$$.set(true);
    this.message$$.set('');
    this.usersApi
      .update(user.id, this.form.getRawValue())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.users$$.update((users) =>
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
