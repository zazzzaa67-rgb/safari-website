"use client";

import { useActionState } from "react";
import { platformSignIn } from "./actions";
import type { LoginState } from "@/app/login/actions";

const initialState: LoginState = {};

export function PlatformLoginForm() {
  const [state, action, pending] = useActionState(platformSignIn, initialState);
  return <form className="auth-form" action={action}>
    <label htmlFor="platform-email">البريد الإلكتروني</label>
    <input id="platform-email" name="email" type="email" autoComplete="username" required maxLength={254} />
    <label htmlFor="platform-password">كلمة المرور</label>
    <input id="platform-password" name="password" type="password" autoComplete="current-password" required maxLength={256} />
    {state.error && <p className="auth-error" role="alert">{state.error}</p>}
    <button className="btn btn-primary auth-submit" type="submit" disabled={pending}>
      {pending ? "جارٍ التحقق من الصلاحية…" : "دخول مسؤول المنصة"}
    </button>
  </form>;
}
