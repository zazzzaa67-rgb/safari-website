"use client";

export function DeleteProgramButton() {
  return <button type="submit" onClick={(event) => {
    if (!window.confirm("هل أنت متأكد من حذف البرنامج؟ لا يمكن التراجع عن الحذف.")) event.preventDefault();
  }}>حذف البرنامج نهائيًا</button>;
}
