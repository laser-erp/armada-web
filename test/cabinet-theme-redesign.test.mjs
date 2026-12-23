/**
 * Раздел «Настройки кабинета → Оформление кабинета» (task-43): редизайн UI
 * в едином стиле Варианта 1. Проверяем статику: карточки-секции, галерея тем
 * с мини-превью (включая «Брендбук 2.0»), живое превью-мини-кабинет, сохранность
 * всех id/обработчиков/логики (форма, пресеты, цвет/контраст, логотип, шрифт,
 * «Где применять», кнопки), мобильный вход и CSS.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

const FORM = read('core/admin-cabinet-theme/act-form-wire2.js');
const WIRE = read('core/admin-cabinet-theme/act-wire1.js');
const PART = read('core/admin-cabinet-theme/admin-cabine-cabinet-theme-space-id.js')
  + read('core/admin-cabinet-theme/admin-cabine-cabinet-theme-preview.js');
const RENDER = read('core/admin-cabinet-theme/admin-cabine-render-cabinet-settings-theme.js');
const CSS = read('redesign-cabinet-theme.css');
const INDEX = read('index.html');
const OPEN = read('core/admin-cabinet-settings/admin-cabine-open-cabinet-settings.js');
const FRAME = read('core/cabinet-frame/cabinet-frame.js');
const SW = read('sw.js');

describe('Оформление кабинета: редизайн (task-43)', () => {
  it('все id и обработчики формы сохранены', () => {
    for (const id of [
      'cabinet-theme-preview-mobile',
      'cabinet-theme-preview-toggle',
      'cabinet-theme-preview-mobile-inner',
      'cabinet-theme-colors',
      'cabinet-theme-accent',
      'cabinet-theme-contrast',
      'cabinet-theme-pick-readable',
      'cabinet-theme-logo-file',
      'cabinet-theme-logo-upload',
      'cabinet-theme-logo-color',
      'cabinet-theme-logo-clear',
      'cabinet-theme-font',
      'cabinet-theme-radius',
      'cabinet-theme-density',
      'cabinet-theme-driver-theme',
      'cabinet-theme-save',
      'cabinet-theme-cancel',
      'cabinet-theme-reset',
      'cabinet-theme-status',
      'cabinet-theme-preview',
    ]) {
      assert.ok(FORM.includes(`id="${id}"`), `форма: сохранён #${id}`);
    }
    // «Где применять»: id чекбоксов подставляет applyItem(id, …)
    assert.match(FORM, /id="\$\{id\}"/, 'applyItem: id из параметра');
    for (const id of ['cabinet-theme-apply-cabinet', 'cabinet-theme-apply-driver', 'cabinet-theme-apply-portal']) {
      assert.ok(FORM.includes(`'${id}'`), 'форма: сохранён #' + id);
    }
    // статус присутствует при любом режиме (сохранение/только просмотр)
    const statusCount = (FORM.match(/id="cabinet-theme-status"/g) || []).length;
    assert.ok(statusCount >= 2, 'статус рендерится во всех ветках (с сохранением / без)');
    assert.match(FORM, /portalRoleLabelFieldHtml/, 'сохранена «Подпись для заказчиков»');
    assert.match(FORM, /cabinet-theme-form|form\.classList\.add\('cabinet-theme-form'\)|renderCabinetSettingsTheme/, 'класс формы сохраняется');
    assert.match(RENDER, /form\.classList\.add\('cabinet-theme-form'\)/, 'renderCabinetSettingsTheme добавляет класс cabinet-theme-form');
  });

  it('секции-карточки: Тема, Цвет фирмы, Шрифт и форма, Логотип, Где применять, Превью', () => {
    for (const title of ['Тема', 'Цвет фирмы', 'Шрифт и форма', 'Логотип', 'Где применять', 'Превью']) {
      assert.ok(FORM.includes(`>${title}<`), 'секция «' + title + '»');
    }
    for (const cls of ['ct-card', 'ct-card-head', 'ct-card-title', 'ct-card-sub', 'ct-card-body']) {
      assert.ok(FORM.includes(cls), 'разметка карточек: ' + cls);
      assert.ok(CSS.includes('.' + cls), 'CSS карточек: .' + cls);
    }
    assert.match(FORM, /ct-card--presets/, 'карточка «Тема»');
    assert.match(FORM, /ct-card--color/, 'карточка «Цвет фирмы»');
    assert.match(FORM, /ct-card--font/, 'карточка «Шрифт и форма»');
    assert.match(FORM, /ct-card--logo/, 'карточка «Логотип»');
    assert.match(FORM, /ct-card--apply/, 'карточка «Где применять»');
    assert.match(FORM, /ct-card--preview/, 'карточка «Превью»');
    assert.match(FORM, /ct-current|id="cabinet-theme-current"/, 'бейдж выбранной темы');
  });

  it('галерея тем: мини-превью (сайдбар/карточки/акцент/шрифт), галочка выбранной, брендбук', () => {
    assert.match(PART, /function cabinetThemePresetTile/);
    for (const cls of [
      'cabinet-theme-tile-thumb-menu',
      'cabinet-theme-tile-thumb-nav on',
      'cabinet-theme-tile-thumb-body',
      'cabinet-theme-tile-thumb-card',
      'cabinet-theme-tile-thumb-accent',
      'cabinet-theme-tile-thumb-aa',
      'cabinet-theme-tile-check',
    ]) {
      assert.ok(PART.includes(cls), 'мини-превью темы: ' + cls);
    }
    assert.match(PART, /--tile-font:/, 'шрифт темы в плитке');
    assert.match(PART, /--tile-menu-ink:/, 'контраст мини-сайдбара');
    assert.match(PART, /officialLogo.*логотип|логотип.*officialLogo|t\.officialLogo/, 'бейдж «логотип» у «Брендбука»');
    assert.match(PART, /data-theme-preset="\$\{esc\(id\)\}"/, 'data-theme-preset сохранён (клик в wire1)');
    assert.match(PART, /aria-pressed="\$\{on \? 'true' : 'false'\}"/, 'aria-pressed сохранён');
    assert.match(CSS, /\.cabinet-theme-tile\.on \.cabinet-theme-tile-check\s*\{\s*display:\s*inline-flex;/, 'галочка видна у выбранной темы');
    assert.match(CSS, /\.cabinet-theme-tile\.on\s*\{[\s\S]*?border:\s*1px solid var\(--ct-accent\)/, 'активная тема — рамка акцентом');
    assert.match(WIRE, /cabinet-theme-current/, 'бейдж текущей темы обновляется при выборе');
  });

  it('живое превью: мини-кабинет (сайдбар, топбар, карточка, кнопки) + зоны применения', () => {
    assert.match(PART, /function cabinetThemePreviewHtml/);
    for (const cls of [
      'cabinet-theme-live-frame',
      'cabinet-theme-live-side',
      'cabinet-theme-live-main',
      'cabinet-theme-live-top',
      'cabinet-theme-live-body',
      'cabinet-theme-live-card',
      'cabinet-theme-live-primary',
      'cabinet-theme-live-secondary',
      'cabinet-theme-live-zones',
    ]) {
      assert.ok(PART.includes(cls), 'превью: ' + cls);
      assert.ok(CSS.includes('.' + cls), 'CSS превью: .' + cls);
    }
    assert.match(PART, /armada-logo-horizontal-white\.svg[\s\S]*?official|official[\s\S]*?armada-logo-horizontal-white\.svg/, 'превью брендбука — официальный логотип');
    assert.match(PART, /apply\.cabinet[\s\S]*?Кабинет логиста[\s\S]*?apply\.driver[\s\S]*?Водители[\s\S]*?apply\.portal[\s\S]*?Портал заказчика/, 'зоны применения в превью');
    assert.match(PART, /font-family:\$\{esc\(fontCss\)\}/, 'шрифт темы в превью');
  });

  it('сохранена вся логика: пресеты, контраст, логотип, плотность, тема водителя, права/блокировки', () => {
    assert.match(RENDER, /cabinetThemePreserveDraft/, 'черновик логотипа не затирается');
    assert.match(RENDER, /cabinetThemeOwnerTariffLocked\(\)/, 'блокировка тарифа');
    assert.match(RENDER, /cabinetThemeLockedHint\(\)/, 'подсказка блокировки');
    assert.match(RENDER, /canEdit/, 'права на редактирование');
    assert.match(WIRE, /readDraftFromForm\(\)/, 'чтение формы');
    assert.match(WIRE, /cabinet-theme-pick-readable/, 'подбор читаемого цвета');
    assert.match(WIRE, /armadaCompressImageFile/, 'сжатие логотипа');
    assert.match(WIRE, /armadaColorsFromLogo/, 'взять цвет из логотипа');
    assert.match(FORM, /cabinet-theme-save/, 'кнопка «Сохранить»');
    assert.match(FORM, /cabinet-theme-cancel/, 'кнопка «Отменить» / «Закрыть»');
    assert.match(FORM, /cabinet-theme-reset/, 'кнопка «Вернуть как было»');
    assert.match(FORM, /cabinet-theme-save">Сохранить/, 'подпись «Сохранить»');
    assert.match(FORM, /cabinet-theme-reset"[^>]*>Вернуть как было/, 'подпись «Вернуть как было»');
    assert.match(FORM, /cabinet-theme-driver-theme/, 'тема для водителей');
    assert.match(FORM, /cabinet-theme-density/, 'плотность');
    assert.match(FORM, /cabinet-theme-radius/, 'скругление');
    assert.match(FORM, /cabinet-theme-font/, 'шрифт');
    assert.match(FORM, /ct-apply-item/, 'пункты «Где применять»');
    assert.match(FORM, /cabinet-theme-apply-cabinet[\s\S]*?cabinet-theme-apply-driver[\s\S]*?cabinet-theme-apply-portal/, 'все 3 зоны применения');
  });

  it('CSS: единый стиль, адаптив 390, липкое превью на ПК', () => {
    assert.match(INDEX, /<link rel="stylesheet" href="\/redesign-cabinet-theme\.css\?v=/);
    assert.match(SW, /'\.\/redesign-cabinet-theme\.css'/);
    assert.match(CSS, /\.cabinet-theme-form \.ct-card\s*\{/);
    assert.match(CSS, /@media \(min-width: 1180px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\) minmax\(300px, 340px\)/, 'ПК: 2 колонки (контент + превью)');
    assert.match(CSS, /position: sticky;[\s\S]*?top: 10px/, 'ПК: липкое превью');
    assert.match(CSS, /@media \(max-width: 799px\)[\s\S]*?font-size: 16px/, 'мобила: поля 16px (без зума iOS)');
    assert.match(CSS, /@media \(max-width: 479px\)/, 'узкий телефон 390');
    assert.match(CSS, /\.ct-presets \.cabinet-theme-tile-thumb\s*\{[\s\S]*?height: 76px/, 'мини-превью тем в CSS');
    assert.match(CSS, /\.cabinet-theme-tile-thumb-aa\s*\{[\s\S]*?font-family: var\(--tile-font/, 'образец шрифта Aa в плитке');
    assert.match(CSS, /\[hidden\]|\.ct-preview-toggle/, 'переключатель превью на мобиле');
  });

  it('открытие «Оформления» у компании без темы не перекрашивает кабинет в «Светлую»', () => {
    // черновик «как по умолчанию» (пресет light без правок) → возвращаем прежний вид (зелёный/красный/Onest)
    assert.match(PART, /function cabinetThemeDraftIsDefault\(\)/);
    assert.match(PART, /if \(n\.preset !== d\.preset\) return false;/);
    assert.match(PART, /if \(n\.accent \|\| n\.logo \|\| n\.font\) return false;/);
    assert.match(WIRE, /cabinetThemeDraftIsDefault/);
    assert.match(WIRE, /!cabinetThemeSaved && cabinetThemeDraftIsDefault\(\)/);
    assert.match(WIRE, /armadaApplyDefaultAppTheme\(\)/);
    assert.match(WIRE, /armadaPaintAdminSidebarBrand\(sp\)/);
    // при сохранённой теме или изменённом черновике — кабинет следует теме
    assert.match(WIRE, /armadaApplySpaceThemeForSpace\(tmp, 'cabinet'\)/);
    // ?theme=… на staging: «Оформление» открывается с тем же пресетом в черновике
    assert.match(RENDER, /armadaParseThemeQuery\(\)/);
    assert.match(RENDER, /urlPreset \? \{ \.\.\.defaultSpaceThemeConfig\(\), preset: urlPreset\.id/);
  });

  it('вход в раздел: заголовок «Оформление кабинета», прокрутка наверх, мобильный пункт меню', () => {
    assert.match(FRAME, /theme: \{\s*h1: 'Оформление кабинета'/, 'заголовок каркаса');
    assert.match(OPEN, /theme:'Оформление кабинета'/, 'заголовок формы');
    assert.match(OPEN, /sc\.scrollTop=0|scrollTop\s*=\s*0/, 'открытие раздела — с начала страницы');
    assert.match(OPEN, /classList\.remove\('cabinet-theme-form'\)/, 'класс «Оформления» снимается на других разделах');
    assert.match(INDEX, /id="admin-nav-settings"[\s\S]*?Настройки кабинета/, 'мобильный пункт «Настройки кабинета» в сайдбаре');
    assert.match(INDEX, /data-nav="settings"/, 'пункт открывает хаб настроек (setAdminNav → openCabinetSettings)');
    assert.match(CSS, /@media \(min-width: 769px\)\s*\{\s*#admin \.admin-nav-item\.admin-nav-settings\s*\{\s*display:\s*none\s*!important;/, 'пункт только для телефона');
  });
});
