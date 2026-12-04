/**
 * O Firebase procura configurações padrão em `globalThis.__FIREBASE_DEFAULTS__`, numa variável de
 * ambiente e, por último, no cookie `__FIREBASE_DEFAULTS__`. Ler `document.cookie` gera a issue
 * "DocumentCookie" (desempenho) no painel Issues do Chrome. Um objeto vazio encerra a busca antes
 * do cookie, sem mudar nada: o app não usa esses padrões (a configuração vem de `firebase.ts`).
 * Este módulo é o primeiro import de `main.tsx`, antes de qualquer código do Firebase rodar.
 */
const target = globalThis as { __FIREBASE_DEFAULTS__?: object }
target.__FIREBASE_DEFAULTS__ ??= {}

export {}
