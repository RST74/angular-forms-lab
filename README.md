# Angular Forms Lab

## Как запустить

Понадобится Node.js 24. После `npm ci` запусти `npm run api` и `npm start` в разных терминалах. Открой [регистрацию](http://localhost:4200/register). Пароль должен содержать минимум 12 символов и занимать до 128 байт.

## Как проверить права

1. Создай аккаунт. С ролью `user` открывается личный кабинет. Попробуй перейти на `/reactive` или `/signals` напрямую — попадёшь обратно в кабинет.
2. В корне проекта выполни `npm run account:admin -- person@example.com`, подставив email своего аккаунта.
3. Обнови страницу. В меню появятся оба редактора. Роль в карточке сотрудника на доступ к ним не влияет.
4. Выйди из аккаунта и открой ссылку на редактор ещё раз. Откроется страница входа.

## Где хранятся данные

Профили для редакторов лежат в `db.json`, аккаунты — в файле `.angular-forms-lab/accounts.sqlite` в домашней папке. Сервер хранит хеши паролей с солью (scrypt). Сессия действует до 8 часов. После выхода или перезапуска API нужно войти заново.

Для запуска вне localhost нужен HTTPS. Проксируй `/api` с того же домена и задай `NODE_ENV=production`, чтобы сервер выставлял флаг `Secure` для cookie.

Тесты Angular запускаются командой `npm test -- --watch=false`, тест API — `npm run test:api`.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Code quality

Run `npm run lint:check` and `npm run format:check` to check the project. Run `npm run lint` and `npm run format` to apply fixes. For individual files, use `npm run lint:fix -- <file>` or `npm run format:fix -- <file>`.
