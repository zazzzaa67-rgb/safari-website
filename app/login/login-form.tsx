"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initialState);

  return (
    <form className="auth-form" action={action}>
      <label htmlFor="email">البريد الإلكتروني</label>
      <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} />
      <label htmlFor="password">كلمة المرور</label>
      <input id="password" name="password" type="password" autoComplete="current-password" required maxLength={256} />
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn btn-primary auth-submit" type="submit" disabled={pending}>
        {pending ? "جارٍ تسجيل الدخول…" : "تسجيل الدخول"}
      </button>
    </form>
  );
}
