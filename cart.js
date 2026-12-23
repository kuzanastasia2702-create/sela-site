/* ===================================================================
   Модуль «Корзина сертификатов» (cart.js)
   Подключается к любой странице одной строкой и запускается вызовом
   SelaCart.init({...}). Сам строит панель корзины и кнопки покупки.
   Требует validators.js (проверка имени и телефона).
   =================================================================== */
(function () {
  'use strict';

  const STORAGE_KEY = 'sela_cart_v1';   // ключ в localStorage
  const MAX_QTY = 10;                   // не больше 10 штук одного номинала
  const ORDER_DIGITS = 6;               // длина числа в номере брони
  const LOG_PREFIX = '[SelaCart]';      // метка сообщений в консоли

  let items = load();                   // состав корзины: [{nominal, qty}]
  let view = {};                          // ссылки на элементы панели

  /* ---------- данные ---------- */

  /**
   * Форматирует сумму: 7000 -> «7 000 ₽».
   * @param {number} amount - сумма в рублях
   * @returns {string}
   */
  const formatMoney = amount => amount.toLocaleString('ru-RU') + ' ₽';
  const getTotal = () =>
    items.reduce((sum, item) => sum + item.nominal * item.qty, 0);
  const getCount = () => items.reduce((sum, item) => sum + item.qty, 0);

  /**
   * Проверяет позицию корзины: нужны целые числа в допустимых границах.
   * Строки и дробные значения (например, из испорченного хранилища)
   * отбрасываются, иначе сумма и счётчик посчитаются неверно.
   * @param {*} item - значение из хранилища
   * @returns {boolean}
   */
  function isValidItem(item) {
    return Boolean(item) &&
      Number.isInteger(item.nominal) && item.nominal > 0 &&
      Number.isInteger(item.qty) && item.qty > 0 && item.qty <= MAX_QTY;
  }

  /**
   * Читает корзину из localStorage. При любой проблеме (хранилище
   * закрыто, данные повреждены) возвращает пустую корзину и пишет
   * предупреждение в консоль, а не прерывает работу сайта.
   * @returns {Array<{nominal: number, qty: number}>}
   */
  function load() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      console.warn(LOG_PREFIX, 'Корзина не прочитана:', error.message);
      return [];
    }
    if (saved === null) return [];           // ничего ещё не сохраняли
    if (!Array.isArray(saved)) {
      console.warn(LOG_PREFIX, 'Данные корзины повреждены, сброшены.');
      return [];
    }
    const valid = saved.filter(isValidItem);
    if (valid.length !== saved.length) {
      console.warn(LOG_PREFIX, 'Повреждённые позиции отброшены:',
        saved.length - valid.length);
    }
    return valid;
  }

  /** Сохраняет корзину. Сбой хранилища не должен ломать покупку. */
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (error) {
      console.warn(LOG_PREFIX, 'Корзина не сохранена:', error.message);
    }
  }

  /* ---------- действия с корзиной ---------- */

  /**
   * Меняет количество сертификатов одного номинала.
   * @param {number} nominal - номинал в рублях
   * @param {number} delta - на сколько изменить (+1, -1)
   */
  function changeQty(nominal, delta) {
    let item = items.find(entry => entry.nominal === nominal);
    if (!item && delta > 0) {
      item = { nominal: nominal, qty: 0 };
      items.push(item);
    }
    if (!item) return;
    item.qty = Math.min(MAX_QTY, item.qty + delta);
    if (item.qty <= 0) items = items.filter(entry => entry !== item);
    save();
    render();
  }

  function clearCart() {
    items = [];
    save();
    render();
  }

  /* ---------- построение интерфейса ---------- */

  /**
   * Создаёт HTML-элемент с классом и содержимым.
   * @param {string} tag - имя тега
   * @param {string} [className] - класс CSS
   * @param {string} [html] - содержимое
   * @returns {HTMLElement}
   */
  function makeElement(tag, className, html) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (html !== undefined) element.innerHTML = html;
    return element;
  }

  /**
   * Ищет элемент страницы. Если его нет, пишет в консоль, чего именно
   * не хватает, и возвращает null (модуль продолжает работу).
   * @param {string} selector - CSS-селектор
   * @param {string} title - название элемента для сообщения
   * @returns {?Element}
   */
  function findElement(selector, title) {
    const element = document.querySelector(selector);
    if (!element) {
      console.warn(LOG_PREFIX, 'Не найден элемент «' + title + '»:', selector);
    }
    return element;
  }

  /** Строит боковую панель корзины и подписывает кнопки на действия. */
  function buildPanel() {
    const wrap = makeElement('div', 'cart-wrap');
    wrap.innerHTML =
      '<div class="cart-overlay" hidden></div>' +
      '<aside class="cart-panel" role="dialog" aria-modal="true" ' +
      'aria-label="Корзина" hidden>' +
      '<div class="cart-head"><h3>Корзина</h3>' +
      '<button type="button" class="cart-close" ' +
      'aria-label="Закрыть">×</button></div>' +
      '<div class="cart-done" hidden></div>' +
      '<div class="cart-list"></div>' +
      '<div class="cart-foot">' +
      '<div class="cart-total">Итого: <b></b></div>' +
      '<input class="cart-name" placeholder="Ваше имя" autocomplete="name">' +
      '<input class="cart-phone" type="tel" placeholder="Телефон" ' +
      'autocomplete="tel">' +
      '<div class="cart-err" aria-live="polite"></div>' +
      '<button type="button" class="btn cart-send">Забронировать</button>' +
      '<p class="cart-note">Оплата и получение сертификата – ' +
      'на кассе магазина.</p>' +
      '</div></aside>';
    document.body.appendChild(wrap);
    view = {
      overlay: wrap.querySelector('.cart-overlay'),
      panel: wrap.querySelector('.cart-panel'),
      list: wrap.querySelector('.cart-list'),
      foot: wrap.querySelector('.cart-foot'),
      total: wrap.querySelector('.cart-total b'),
      name: wrap.querySelector('.cart-name'),
      phone: wrap.querySelector('.cart-phone'),
      err: wrap.querySelector('.cart-err'),
      done: wrap.querySelector('.cart-done'),
      closeButton: wrap.querySelector('.cart-close')
    };
    view.closeButton.onclick = closePanel;
    view.overlay.onclick = closePanel;
    wrap.querySelector('.cart-send').onclick = sendOrder;
    view.list.addEventListener('click', function (event) {   // кнопки + − ×
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      const nominal = Number(button.dataset.nominal);
      if (button.dataset.action === 'inc') changeQty(nominal, 1);
      if (button.dataset.action === 'dec') changeQty(nominal, -1);
      if (button.dataset.action === 'del') changeQty(nominal, -MAX_QTY);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closePanel();
    });
  }

  /**
   * Выводит кнопки выбора номинала.
   * @param {Element} box - блок, куда добавить кнопки
   * @param {number[]} nominals - список номиналов
   */
  function buildProducts(box, nominals) {
    box.appendChild(makeElement('p', 'cart-title', 'Выберите номинал:'));
    const row = makeElement('div', 'cart-chips');
    nominals.forEach(function (nominal) {
      const chip = makeElement('button', 'chip',
        formatMoney(nominal) + '<span>в корзину</span>');
      chip.type = 'button';
      chip.onclick = function () {
        changeQty(nominal, 1);
        openPanel();
      };
      row.appendChild(chip);
    });
    box.appendChild(row);
  }

  /* ---------- отображение ---------- */

  /** Перерисовывает счётчик на кнопке меню, список позиций и итог. */
  function render() {
    if (view.badge) {                  // счётчик на кнопке в меню
      view.badge.textContent = getCount();
      view.badge.hidden = getCount() === 0;
    }
    if (!view.list) return;
    view.list.innerHTML = items.length ? items.map(function (item) {
      return '<div class="cart-row"><div><b>' + formatMoney(item.nominal) +
        '</b><small>' + formatMoney(item.nominal * item.qty) +
        '</small></div><div class="cart-qty">' +
        '<button type="button" data-action="dec" data-nominal="' +
        item.nominal + '" aria-label="Меньше">−</button>' +
        '<span>' + item.qty + '</span>' +
        '<button type="button" data-action="inc" data-nominal="' +
        item.nominal + '" aria-label="Больше">+</button>' +
        '<button type="button" class="del" data-action="del" ' +
        'data-nominal="' + item.nominal + '" aria-label="Удалить">×</button>' +
        '</div></div>';
    }).join('') : '<p class="cart-empty">Корзина пуста. Выберите номинал ' +
      'сертификата в разделе «Подарочный сертификат».</p>';
    view.total.textContent = formatMoney(getTotal());
    view.foot.hidden = items.length === 0;
  }

  function openPanel() {
    view.done.hidden = true;
    view.panel.hidden = false;
    view.overlay.hidden = false;
    document.body.classList.add('cart-lock');
    render();
    view.closeButton.focus();          // фокус внутрь панели (для клавиатуры)
  }

  function closePanel() {
    if (!view.panel) return;
    view.panel.hidden = true;
    view.overlay.hidden = true;
    document.body.classList.remove('cart-lock');
  }

  /* ---------- оформление брони ---------- */

  /** Проверяет данные покупателя и «оформляет» бронь (без сервера). */
  function sendOrder() {
    try {
      const nameOk = SelaValidators.isNameValid(view.name.value);
      const phoneOk = SelaValidators.isPhoneValid(view.phone.value);
      view.err.textContent = nameOk && phoneOk ? '' :
        'Укажите имя и телефон, например +7 905 123-45-67';
      if (!nameOk || !phoneOk) return;
      // Учебная версия: заказ не уходит на сервер, только создаётся номер.
      const number = 'SC-' + String(Date.now()).slice(-ORDER_DIGITS);
      view.done.innerHTML = '<h3>Спасибо!</h3><p>Бронь <b>№ ' + number +
        '</b> на сумму <b>' + formatMoney(getTotal()) + '</b> принята.</p>' +
        '<p>Назовите номер на кассе, оплатите и получите сертификат.</p>';
      view.done.hidden = false;
      view.name.value = '';
      view.phone.value = '';
      clearCart();
    } catch (error) {
      console.error(LOG_PREFIX, 'Бронь не оформлена:', error);
      view.err.textContent = 'Не удалось оформить бронь, попробуйте ещё раз.';
    }
  }

  /* ---------- точка входа модуля ---------- */
  window.SelaCart = {
    /**
     * Запускает модуль.
     * @param {Object} options
     * @param {number[]} options.nominals - номиналы сертификатов
     * @param {string} options.products - селектор блока для кнопок
     * @param {string} options.openButton - селектор кнопки корзины
     * @param {string} options.badge - селектор счётчика
     * @throws {Error} если не подключён validators.js или нет nominals
     */
    init: function (options) {
      if (!window.SelaValidators) {
        throw new Error('cart.js требует подключённый validators.js');
      }
      if (!options || !Array.isArray(options.nominals) ||
          options.nominals.length === 0) {
        throw new Error('SelaCart.init: не задан список nominals');
      }
      buildPanel();
      view.badge = findElement(options.badge, 'счётчик корзины');
      const box = findElement(options.products, 'блок номиналов');
      if (box) buildProducts(box, options.nominals);
      const button = findElement(options.openButton, 'кнопка корзины');
      if (button) button.addEventListener('click', openPanel);
      render();
    },
    open: openPanel,
    close: closePanel,
    count: getCount,
    total: getTotal
  };
})();
