/* ===================================================================
   Модуль «Проверка данных» (validators.js)
   Общие правила проверки имени и телефона для всех форм сайта:
   заявки соискателя и брони сертификата в корзине.
   =================================================================== */
(function () {
  'use strict';

  const MIN_NAME_LENGTH = 2;             // имя: минимум 2 символа
  const SHORT_PHONE_DIGITS = 10;         // 9051234567
  const FULL_PHONE_DIGITS = 11;          // +7 905 123-45-67 или 8 905 ...
  const NAME_PATTERN = /^[A-Za-zА-Яа-яЁё\s-]+$/;   // буквы, пробел, дефис
  const COUNTRY_CODE_PATTERN = /^[78]/;  // 11 цифр должны начинаться с 7 или 8

  /**
   * Проверяет имя.
   * @param {string} value - строка из поля ввода
   * @returns {boolean} true, если имя подходит
   */
  function isNameValid(value) {
    const name = String(value).trim();
    return name.length >= MIN_NAME_LENGTH && NAME_PATTERN.test(name);
  }

  /**
   * Проверяет телефон: пробелы, скобки и дефисы игнорируются.
   * @param {string} value - строка из поля ввода
   * @returns {boolean} true, если цифр достаточно и код страны верный
   */
  function isPhoneValid(value) {
    const digits = String(value).replace(/\D/g, '');   // только цифры
    return digits.length === SHORT_PHONE_DIGITS ||
      (digits.length === FULL_PHONE_DIGITS &&
       COUNTRY_CODE_PATTERN.test(digits));
  }

  window.SelaValidators = Object.freeze({ isNameValid, isPhoneValid });
})();
