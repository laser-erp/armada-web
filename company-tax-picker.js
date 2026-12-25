/* Регистрация кабинета: при выборе системы налогообложения подставляем стандартную ставку.
   Поля компании (taxSystem/taxRate/vatPayer) уходят в API регистрации; менять можно в карточке компании. */
(function () {
  var RATES = { osno: 25, usn_income: 6, usn_profit: 15, ausn_income: 8, ausn_profit: 20, npd: 6 };
  var PAIRS = { 'logist-reg-tax-system': 'logist-reg-tax-rate', 'owner-reg-tax-system': 'owner-reg-tax-rate' };
  document.addEventListener('change', function (ev) {
    var el = ev && ev.target;
    if (!el || !el.id || !Object.prototype.hasOwnProperty.call(PAIRS, el.id)) return;
    var rate = document.getElementById(PAIRS[el.id]);
    if (rate && RATES[el.value] != null) rate.value = String(RATES[el.value]);
  });
})();
