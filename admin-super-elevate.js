/**
 * Step-up суперадмина: иконка в шапке, POST /auth/super-elevate | super-de-elevate.
 */

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => wireAdminSuperElevateUi());
  } else {
    wireAdminSuperElevateUi();
  }
}
