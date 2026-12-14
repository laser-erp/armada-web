/** Суперадмин: лёгкий hub и state по одному кабинету (feat/super-fast-1019). */
const ARMADA_SUPER_SPACE_CACHE_MAX = 3;
const armadaSuperSpaceCache = new Map();
let armadaSuperApiAvailable = null;
let armadaSuperLoadToken = 0;
