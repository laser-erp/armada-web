/* АРМАДА core/sync — persist, push, pull, applyPayload (фаза 1.1) */
/** БАГИ №170: машины, добавленные локально (кабинет частника) и ещё не ушедшие на сервер, — applyPayload не затирает их ответом сервера. */
const pendingLocalVehicleIds=new Set();
