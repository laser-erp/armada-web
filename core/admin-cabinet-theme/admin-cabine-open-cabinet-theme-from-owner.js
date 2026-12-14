/* Функции из admin-cabinet-theme.js (openCabinetThemeFromOwner, renderOwnerDriverTheme) — перенесено без изменений, фаза 7.4. Грузится ДО admin-cabinet-theme.js. */

function openCabinetThemeFromOwner() {
  if (typeof ownerDriverShowView === 'function') {
    ownerDriverShowView('theme');
  }
}

function renderOwnerDriverTheme() {
  const el = $('owner-driver-view');
  if (!el) return;
  el.classList.remove('owner-driver-narrow');
  el.classList.add('owner-driver-theme-wide');
  el.innerHTML = `<h2 class="owner-driver-h2">Оформление</h2><div id="owner-driver-theme-form" class="cabinet-theme-form"></div>`;
  const form = $('owner-driver-theme-form');
  if (form && typeof renderCabinetSettingsTheme === 'function') renderCabinetSettingsTheme(form);
}
