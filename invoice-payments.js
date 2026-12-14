/* Оплаты по счетам заказчика: статусы, отметки, долги по ИНН (armada-api). */
const INVOICE_PAYMENT_STATUS = {
  UNPAID: 'не оплачен',
  PARTIAL: 'частично оплачен',
  PAID: 'оплачен',
};

let _invoicePaymentsViewByKey = null;
let _invoicePaymentsDebtRows = null;
let _invoicePaymentsCacheAt = 0;
const INVOICE_PAYMENTS_CACHE_MS = 40000;

let _customerInvoicesApiItems = null;
