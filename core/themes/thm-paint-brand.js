/* Функции тем (armadaPaintAdminSidebarBrand, armadaPaintDriverBrand, armadaPaintPortalBrand) — перенесено без изменений (разделение >200 строк). */
function armadaPaintAdminSidebarBrand(space) {
  var brand = document.querySelector('.admin-sidebar-brand span');
  var img = document.querySelector('.admin-sidebar-logo');
  if (brand && space && space.name) brand.textContent = space.name;
  else if (brand) brand.textContent = 'АРМАДА';
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('cabinet', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  /* Тема «Брендбук 2.0»: без своего логотипа компании — официальный белый горизонтальный. */
  var fallback = armadaPresetOfficialLogo() ? '/brand/armada-logo-horizontal-white.svg' : '/icons/icon-192.png';
  armadaPaintBrandLogo(logo, img, fallback);
  if (armadaPresetOfficialLogo() && !logo) {
    try { img && img.classList.add('has-official-logo'); } catch (_) {}
  } else {
    try { img && img.classList.remove('has-official-logo'); } catch (_) {}
  }
}

function armadaPaintDriverBrand(space) {
  var who = document.querySelector('.driver-topbar .driver-who');
  if (!who) return;
  var img = document.getElementById('driver-space-logo');
  if (!img) {
    img = document.createElement('img');
    img.id = 'driver-space-logo';
    img.className = 'driver-space-logo';
    img.classList.add('armada-brand-logo-wide');
    img.removeAttribute('width');
    img.removeAttribute('height');
    img.alt = '';
    who.insertBefore(img, who.firstChild);
  }
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('driver', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  if (logo) {
    img.src = logo;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
}

function armadaPaintPortalBrand(space) {
  var bar = document.querySelector('#customer-portal .form-topbar');
  if (!bar) return;
  var img = document.getElementById('cust-portal-logo');
  if (!img) {
    img = document.createElement('img');
    img.id = 'cust-portal-logo';
    img.className = 'cust-portal-logo';
    img.classList.add('armada-brand-logo-wide');
    img.removeAttribute('width');
    img.removeAttribute('height');
    img.alt = '';
    var head = document.getElementById('cust-portal-head');
    // 17.12: в едином каркасе /z заголовок-бренд лежит внутри .cust-top-crumb — вставляем логотип
    // в его реального родителя (иначе insertBefore падал и renderCustomerPortal обрывался).
    if (head && head.parentNode) head.parentNode.insertBefore(img, head);
    else if (head) bar.insertBefore(img, head);
    else bar.appendChild(img);
  }
  var logo =
    space && space.theme && armadaShouldApplySpaceTheme('portal', space.theme) && space.theme.logo
      ? space.theme.logo
      : null;
  if (logo) {
    img.src = logo;
    img.hidden = false;
  } else {
    img.removeAttribute('src');
    img.hidden = true;
  }
}
