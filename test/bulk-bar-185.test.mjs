// БАГИ №185: на компьютере (≥960px) шапка списка скрыта, а панель «Удалить/Назначить (N)» лежит в ней — при отметках шапку показываем.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const css = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'redesign-light.css'), 'utf8');

test('№185: шапка с открытой панелью отметок не скрыта, остальное в ней скрыто', () => {
  assert.match(css, /\.orders-board-head:has\(\.admin-bulk-bar--open\)\{display:block/);
  assert.match(css, /\.orders-board-head:has\(\.admin-bulk-bar--open\) > :not\(\.admin-bulk-bar\)\{display:none\}/);
});
