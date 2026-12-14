/* Единая точка UI: модуль и функция кабинета (фаза 6). */
function cabinetModuleEnabledForUi(moduleId, spaceOpt) {
  const mid = String(moduleId || '').trim();
  if (!mid) return true;
  let sp = spaceOpt;
  if (!sp && typeof currentSpaceId === 'function' && typeof findSpaceById === 'function') {
    const sid = currentSpaceId();
    sp = sid ? findSpaceById(sid) : null;
  }
  if (!sp) return true;
  if (typeof spaceModuleEnabled === 'function') return spaceModuleEnabled(sp, mid);
  return true;
}

function cabinetFunctionEnabledForUi(moduleId, functionId, spaceOpt) {
  const mod = String(moduleId || '').trim();
  const fn = String(functionId || '').trim();
  if (!mod || !fn) return true;
  if (!cabinetModuleEnabledForUi(mod, spaceOpt)) return false;
  if (typeof spaceFunctionEnabled === 'function') {
    let sp = spaceOpt;
    if (!sp && typeof currentSpaceId === 'function' && typeof findSpaceById === 'function') {
      const sid = currentSpaceId();
      sp = sid ? findSpaceById(sid) : null;
    }
    if (!sp) return true;
    return spaceFunctionEnabled(sp, mod, fn);
  }
  return true;
}
