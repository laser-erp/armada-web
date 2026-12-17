/**
 * Раздел логиста «Парк» → «Рабочий стол логиста» (ветка cursor/park-rename, task-11).
 * Решение по вёрстке: в меню 220px и в переключателе — короткое «Рабочий стол»,
 * в заголовке/обучении/помощи/подсказках — полное «Рабочий стол логиста».
 * «Парк» как машины/свой автопарк/режим «Кто везёт» и внутренние ключи (data-nav, data-park-ex, id) не тронуты.
 * «Заявки» как внутренние вкладки/фильтры (водитель, «Заявки на подключение», фильтры заявок) — не тронуты.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(root, rel), 'utf8');

// 1. Левое меню, заголовок, переключатель раздела и подсказка.
{
  const index = read('index.html');
  assert.match(index, /data-nav="orders"[^>]*>[\s\S]*?<\/svg>Рабочий стол<\/button>/, 'левое меню: пункт «Рабочий стол» (короткая подпись для 220px)');
  assert.match(index, /<h1 id="admin-title">Рабочий стол логиста<\/h1>/, 'заголовок страницы «Рабочий стол логиста»');
  assert.match(index, /aria-label="Рабочий стол логиста или биржа"/, 'переключатель раздела: «Рабочий стол логиста или биржа»');
  assert.match(index, /data-park-ex="park" id="admin-goto-park">Рабочий стол<\/button>/, 'кнопка «Рабочий стол»; data-park-ex="park" сохранён');
  assert.match(index, /aria-label="Рабочий стол логиста и биржа" title="Рабочий стол логиста и биржа"/, 'подсказка раздела «Рабочий стол логиста и биржа»');
  assert.ok(!index.includes('<h1 id="admin-title">Парк</h1>'), 'старый заголовок «Парк» не остался');
  assert.ok(!index.includes('<h1 id="admin-title">Заявки</h1>'), 'промежуточный заголовок «Заявки» не остался');
  assert.ok(!index.includes('id="admin-goto-park">Парк<'), 'старая кнопка «Парк» не осталась');
  assert.ok(!index.includes('id="admin-goto-park">Заявки<'), 'промежуточная кнопка «Заявки» не осталась');
  // внутренняя вкладка водителя «Заявки» не переименована
  assert.match(index, /id="btn-orders">[\s\S]{0,120}?<\/span>Заявки<\/button>/, 'вкладка водителя «Заявки» не тронута');
}

// 2. Динамический заголовок (в т.ч. супер-админ: «Рабочий стол логиста · фирма»).
{
  const chrome = read('cabinets/tk/admin/admin-maybe-notify-admin-inbox-updates.js');
  assert.match(chrome, /if\(title\) title\.textContent='Рабочий стол логиста';/, 'заголовок без админа — «Рабочий стол логиста»');
  assert.match(chrome, /state\.adminFilter==='exchange'\?'Биржа'\s*:\s*'Рабочий стол логиста';/, 'раздел по умолчанию — «Рабочий стол логиста»');
  assert.equal((chrome.match(/section==='Рабочий стол логиста'\|\|section==='Биржа'/g) || []).length, 2, 'супер-админ: «Рабочий стол логиста · фирма» в обоих режимах');
  assert.ok(!chrome.includes('Парк'), 'в модуле заголовка не осталось «Парк»');
  assert.ok(!chrome.includes('Заявки'), 'в модуле заголовка не осталось промежуточных «Заявки»');
}

// 3. Обучение и подсказки.
{
  const onboarding = read('onboarding.js');
  assert.match(onboarding, /<strong>Рабочий стол логиста<\/strong> — заказы и машины вашего перевозчика/, 'тур: «Рабочий стол логиста — заказы и машины…»');
  assert.ok(onboarding.includes('без своего парка'), '«без своего парка» (свой автопарк) не тронуто');
  assert.ok(!onboarding.includes('<strong>Парк</strong>'), 'старое имя раздела в туре не осталось');
  assert.ok(!onboarding.includes('<strong>Заявки</strong>'), 'промежуточное имя раздела в туре не осталось');
  assert.ok(onboarding.includes("title:'Заявки'"), 'шаг тура водителя «Заявки» не тронут');

  const help = read('help.html');
  assert.match(help, /<h3>Рабочий стол логиста и биржа<\/h3>/, 'помощь: заголовок «Рабочий стол логиста и биржа»');
  assert.match(help, /Сверху <strong>Рабочий стол логиста<\/strong>\./, 'помощь: «Сверху Рабочий стол логиста»');
  assert.match(help, /Рабочий стол логиста как обычно; биржа/, 'помощь: «Рабочий стол логиста как обычно»');
  assert.match(help, /Фильтры заявок:/, 'помощь: «Фильтры заявок» — внутренние фильтры по заявкам, не имя раздела');

  const cce = read('cabinets/tk/shared/catalogs/company-editor/cce-form-html.js');
  assert.match(cce, /Рабочий стол логиста как обычно\. Если включить диспетчера, появится Биржа/, 'редактор компании: «Рабочий стол логиста как обычно»');

  const docs = read('core/admin-docs/admin-docs-admin-docs-space-id.js');
  assert.match(docs, /Создайте заказ в разделе «Рабочий стол логиста»/, 'документы: пустое состояние ведёт в «Рабочий стол логиста»');
}

// 4. Не переименовано лишнее: «Парк» = машины/свой автопарк и режим «Кто везёт».
{
  const index = read('index.html');
  assert.match(index, /<span class="admin-nav-label">Свой автопарк<\/span>/, '«Свой автопарк» в меню на месте');
  assert.match(index, /<option value="direct">Свой парк перевозчика/, '«Свой парк перевозчика» на месте');
  assert.match(index, /id="create-exec-switch"[\s\S]*?data-exec="own"[^>]*>Парк<\/button>/, 'режим «Кто везёт»: «Парк» (свой водитель) оставлен');

  const help = read('help.html');
  assert.match(help, /Кто везёт: Парк \(наш водитель\)/, 'помощь: режим «Кто везёт: Парк (наш водитель)» согласован с формой');
  assert.match(help, /Свой автопарк/, 'помощь: «Свой автопарк» на месте');
  assert.match(help, /Свой парк не отключается/, 'помощь: «Свой парк не отключается» на месте');

  const cce = read('cabinets/tk/shared/catalogs/company-editor/cce-form-html.js');
  assert.match(cce, /Парк «нашей фирмы» — ФИО и телефон/, '«Парк „нашей фирмы“» не тронут');
  assert.match(cce, /Авто парка/, '«Авто парка» не тронуто');

  const fleet = read('core/admin-cabinet-settings/admin-cabine-render-cabinet-settings-fleet.js');
  assert.ok(fleet.includes('data-l="Парк"'), 'колонка data-l="Парк" не тронута');
  assert.ok(fleet.includes('Парк, адреса'), 'колонка «Парк, адреса» не тронута');
  assert.ok(fleet.includes('Парк «${esc(co.name)}»'), '«Парк „фирма“» в настройках не тронут');

  const pickers = read('cabinets/tk/roles/logist/blocks/order-create/logist-create-pickers.js');
  assert.ok(pickers.includes("hasPark?'Парк или биржа: сначала свои машины, остаток партнёрам'"), 'подсказка «Кто везёт» — про свой парк');

  const head = read('core/app/app-head-1.js');
  assert.ok(head.includes("own:'Парк'"), 'код исполнения own → «Парк» (свой парк) оставлен');
}

console.log('park-rename-section.test.mjs: ok');
