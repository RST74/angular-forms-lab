import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatInput } from '@angular/material/input';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { HttpErrorResponse } from '@angular/common/http';
import { Auth } from '../../core/services/auth';

@Component({
  selector: 'app-auth-page',
  imports: [ReactiveFormsModule, RouterLink, MatButton, MatInput, MatFormField, MatLabel],
  templateUrl: './auth-page.html',
  styles: [
    `
      :host,
      form {
        display: grid;
        gap: 1rem;
      }
      :host {
        max-width: 24rem;
        margin: 2rem auto;
      }
    `,
  ],
})
export class AuthPage {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  readonly registering = inject(ActivatedRoute).snapshot.routeConfig?.path === 'register';
  readonly busy$$ = signal(false);
  readonly error$$ = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(this.registering ? 12 : 1)]],
  });
  submit() {
    if (this.busy$$()) return;
    this.error$$.set('');
    const credentials = this.form.getRawValue();
    if (this.form.invalid || new TextEncoder().encode(credentials.password).length > 128) {
      this.error$$.set('Проверьте email и длину пароля (до 128 байт).');
      return;
    }
    this.busy$$.set(true);
    this.auth.authenticate(this.registering ? 'register' : 'login', credentials).subscribe({
      next: () => {
        this.form.controls.password.reset();
        void this.router.navigateByUrl('/account');
      },
      error: (err: unknown) => {
        this.busy$$.set(false);
        this.error$$.set(
          err instanceof HttpErrorResponse && typeof err.error?.message === 'string'
            ? err.error.message
            : 'Не удалось отправить форму. Попробуйте ещё раз.',
        );
      },
    });
  }
}
