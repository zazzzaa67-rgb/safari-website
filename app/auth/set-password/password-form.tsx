"use client";

import { useActionState } from "react";
import { setPassword, type SetPasswordState } from "./actions";

const initialState: SetPasswordState = {};

export function PasswordForm() {
  const [state, action, pending] = useActionState(setPassword, initialState);

  return (
    <form className="auth-form" action={action}>
      <label htmlFor="password">كلمة المرور الجديدة</label>
      <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      <label htmlFor="password_confirmation">تأكيد كلمة المرور</label>
      <input id="password_confirmation" name="password_confirmation" type="password" autoComplete="new-password" minLength={10} maxLength={128} required />
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn btn-primary auth-submit" type="submit" disabled={pending}>
        {pending ? "جارٍ حفظ كلمة المرور…" : "حفظ كلمة المرور"}
      </button>
    </form>
  );
}
