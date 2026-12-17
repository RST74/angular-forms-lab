import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { authUrl } from '../services/auth';

async function encrypt(password: string, nonce: string, key: JsonWebKey) {
  const publicKey = await crypto.subtle.importKey(
    'jwk',
    key,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt'],
  );
  const bytes = new TextEncoder().encode(nonce + ':' + password);
  const cipher = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, bytes);
  return btoa(String.fromCharCode(...new Uint8Array(cipher)));
}

export const passwordInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'POST' || ![authUrl + '/login', authUrl + '/register'].includes(req.url))
    return next(req);
  const { email, password } = req.body as { email: string; password: string };
  const action = req.url.endsWith('/login') ? 'login' : 'register';
  return inject(HttpClient)
    .get<{ nonce: string; publicKey: JsonWebKey }>(authUrl + '/challenge', { params: { action } })
    .pipe(
      switchMap(({ nonce, publicKey }) =>
        from(encrypt(password, nonce, publicKey)).pipe(
          switchMap((ciphertext) => next(req.clone({ body: { email, nonce, ciphertext } }))),
        ),
      ),
    );
};
