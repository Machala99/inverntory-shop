/* ==========================================================================
   momo-data.js — V1 data model, straight from the consolidated spec:
   users(roles) · products · sales · history · shop_settings.
   Whole-integer FCFA, UTC storage, WAT (UTC+1) display and day rules.
   No categories, suppliers, purchase orders, movements or reorder overrides.
   ========================================================================== */
(function (window) {
  'use strict';

  var STORAGE_KEY = 'momo.inventory.v1';
  var SEED_VERSION = 3;
  var LOW_STOCK_THRESHOLD = 5;
  var TIME_ZONE = 'Africa/Douala';
  var UNITS = ['piece', 'pack', 'bag', 'bottle', 'kg', 'litre', 'bunch', 'heap', 'basket'];

  /* ------------------------------------------------------------- WAT time */
  function watDateKey(date) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(date);
  }

  function watTimeString(date) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false
    }).format(date);
  }

  function parseHHMM(value) {
    var match = /^(\d{2}):(\d{2})$/.exec(String(value || ''));
    if (!match) return null;
    var hours = Number(match[1]);
    var minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }

  function nowHHMM(date) {
    var text = watTimeString(date);
    return parseHHMM(text);
  }

  function todayKey() {
    return watDateKey(new Date());
  }

  function at(daysAgo, hour, minute) {
    var d = new Date();
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  }

  function hoursAgo(hours) {
    return new Date(Date.now() - hours * 3600 * 1000).toISOString();
  }

  /* ----------------------------------------------------------- normalising */
  function normalizeName(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function normalizeBrand(value) {
    return normalizeName(value)
      .toLowerCase()
      .replace(/(^|\s)([a-zà-ÿ])/g, function (match, space, letter) {
        return space + letter.toUpperCase();
      });
  }

  function duplicateKey(name, brand) {
    return (normalizeName(name) + '|' + normalizeBrand(brand)).toLowerCase();
  }

  function slug(value) {
    return normalizeName(value)
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function nextProductId(name, brand, products) {
    var base = [slug(name), slug(brand)].filter(Boolean).join('-') || 'ITEM';
    var pattern = new RegExp('^' + base.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '-(\\d{3})$');
    var max = 0;
    (products || []).forEach(function (product) {
      var match = pattern.exec(product.sku || '');
      if (match) max = Math.max(max, Number(match[1]));
    });
    return base + '-' + String(max + 1).padStart(3, '0');
  }

  function findDuplicate(products, name, brand, ignoreId) {
    var key = duplicateKey(name, brand);
    return products.filter(function (product) {
      if (product.isDeleted) return false;
      if (ignoreId && product.id === ignoreId) return false;
      return duplicateKey(product.name, product.brand || '') === key;
    })[0] || null;
  }

  /* ----------------------------------------------------------------- seed */
  function seed() {
    var settings = {
      store: 'Momo Stores',
      ownerName: 'Momo Ekema',
      sellerName: 'Mira',
      openingTime: '07:00',
      closingTime: '19:00',
      manualOverride: 'NONE',
      overrideDate: '',
      autoLockMinutes: 5
    };

    var products = [
      { id: 'prd-soap', name: 'Soap', brand: 'Omo', unit: 'piece', sku: 'SOAP-OMO-001', cost: 400, price: 500, qty: 9, isDeleted: false },
      { id: 'prd-para', name: 'Paracetamol 500mg', brand: '', unit: 'pack', sku: 'PARA-500-001', cost: 250, price: 400, qty: 3, isDeleted: false },
      { id: 'prd-malta', name: 'Malta Guinness', brand: 'Guinness', unit: 'pack', sku: 'MALT-GUI-001', cost: 1800, price: 2500, qty: 22, isDeleted: false },
      { id: 'prd-water', name: 'Bottled Water 1.5L', brand: 'Supermont', unit: 'bottle', sku: 'WATE-150-001', cost: 250, price: 400, qty: 0, isDeleted: false },
      { id: 'prd-toothpaste', name: 'Toothpaste', brand: 'Signal', unit: 'piece', sku: 'TOOT-SIG-001', cost: 700, price: 1000, qty: 4, isDeleted: false },
      { id: 'prd-exercise', name: 'Exercise Book A4', brand: '', unit: 'piece', sku: 'EXER-A4-001', cost: 350, price: 500, qty: 60, isDeleted: false },
      { id: 'prd-detergent', name: 'Detergent', brand: 'Sunlight', unit: 'bag', sku: 'DETE-SUN-001', cost: 900, price: 1300, qty: 18, isDeleted: false },
      { id: 'prd-sanitizer', name: 'Hand Sanitizer 250ml', brand: '', unit: 'bottle', sku: 'SANI-250-001', cost: 1200, price: 1800, qty: 12, isDeleted: false }
    ];

    var saleTimeA = hoursAgo(0.5);
    var saleTimeB = hoursAgo(0.1);

    var sales = [
      {
        id: 'sale-001', at: saleTimeA, productId: 'prd-soap', productName: 'Soap - Omo',
        qty: 1, priceAtSale: 500, costAtSale: 400, total: 500, profit: 100,
        soldBy: settings.ownerName
      },
      {
        id: 'sale-002', at: saleTimeB, productId: 'prd-malta', productName: 'Malta Guinness - Guinness',
        qty: 2, priceAtSale: 2500, costAtSale: 1800, total: 5000, profit: 1400,
        soldBy: settings.ownerName
      }
    ];

    var history = [
      {
        id: 'h-001', at: saleTimeB, type: 'SALE', productId: 'prd-malta', userName: settings.ownerName,
        details: 'Sold 2 Malta Guinness - Guinness · 5 000 FCFA',
        ownerOnly: 'Profit 1 400 FCFA · cost 1 800 FCFA each'
      },
      {
        id: 'h-002', at: saleTimeA, type: 'SALE', productId: 'prd-soap', userName: settings.ownerName,
        details: 'Sold 1 Soap - Omo · 500 FCFA',
        ownerOnly: 'Profit 100 FCFA · cost 400 FCFA each'
      },
      {
        id: 'h-003', at: at(2, 9, 15), type: 'ADD_PRODUCT', productId: 'prd-detergent',
        userName: settings.ownerName, details: 'Added Detergent - Sunlight · DETE-SUN-001'
      },
      {
        id: 'h-004', at: at(3, 10, 0), type: 'ADD_QUANTITY', productId: 'prd-exercise',
        userName: settings.ownerName, details: 'Added 40 Exercise Book A4'
      }
    ];

    return {
      version: SEED_VERSION,
      settings: settings,
      users: [
        {
          id: 'user-owner',
          name: settings.ownerName,
          role: 'OWNER',
          username: 'owner',
          pinHash: '',
          pinSalt: '',
          pinIterations: 120000,
          pinVersion: 1,
          isActive: true,
          createdAt: new Date().toISOString()
        }
      ],
      products: products,
      sales: sales,
      history: history
    };
  }

  function label(product) {
    if (!product) return '';
    return product.brand ? product.name + ' - ' + product.brand : product.name;
  }

  /* -------------------------------------------------------------- storage */
  function read() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== SEED_VERSION) return null;
      if (!Array.isArray(parsed.products) || !Array.isArray(parsed.sales)) return null;
      if (!Array.isArray(parsed.history)) parsed.history = [];
      if (!Array.isArray(parsed.users) || !parsed.users.length) {
        parsed.users = [{
          id: 'user-owner',
          name: parsed.settings.ownerName,
          role: 'OWNER',
          username: 'owner',
          pinHash: '',
          pinSalt: '',
          pinIterations: 120000,
          pinVersion: 1,
          isActive: true,
          createdAt: new Date().toISOString()
        }];
      }
      return parsed;
    } catch (error) {
      return null;
    }
  }

  var cachedState = null;

  function state() {
    if (!cachedState) {
      cachedState = read() || seed();
      save(cachedState);
    }
    return cachedState;
  }

  function save(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      return false;
    }
  }

  function reset() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      /* ignore */
    }
    cachedState = null;
    return seed();
  }

  /* ---------------------------------------------------------------- stats */
  function salesToday(state, at) {
    var key = watDateKey(at || new Date());
    return state.sales.filter(function (sale) {
      return watDateKey(new Date(sale.at)) === key;
    });
  }

  function computeStats(state) {
    var active = state.products.filter(function (product) {
      return !product.isDeleted;
    });
    var units = 0;
    var costValue = 0;
    var sellValue = 0;
    var lowCount = 0;
    var outCount = 0;
    var byId = {};

    active.forEach(function (product) {
      byId[product.id] = product;
      units += product.qty;
      costValue += product.cost * product.qty;
      sellValue += product.price * product.qty;
      if (product.qty === 0) outCount += 1;
      else if (product.qty <= LOW_STOCK_THRESHOLD) lowCount += 1;
    });

    var lowStock = active
      .filter(function (product) {
        return product.qty <= LOW_STOCK_THRESHOLD;
      })
      .sort(function (a, b) {
        return a.qty - b.qty;
      });

    var today = salesToday(state);
    var todaySales = today.reduce(function (sum, sale) {
      return sum + sale.total;
    }, 0);
    var todayProfit = today.reduce(function (sum, sale) {
      return sum + sale.profit;
    }, 0);

    return {
      productCount: active.length,
      units: units,
      costValue: costValue,
      sellValue: sellValue,
      lowCount: lowCount,
      outCount: outCount,
      lowStock: lowStock,
      threshold: LOW_STOCK_THRESHOLD,
      todaySales: todaySales,
      todayProfit: todayProfit,
      todayCount: today.length,
      productsById: byId
    };
  }

  /* ------------------------------------------------------------ shop hours */
  function resolveOverride(settings) {
    if (!settings.overrideDate || settings.overrideDate !== todayKey()) return 'NONE';
    return settings.manualOverride || 'NONE';
  }

  function isShopOpen(state, at) {
    var override = resolveOverride(state.settings);
    if (override === 'FORCE_OPEN') return true;
    if (override === 'FORCE_CLOSED') return false;

    var open = parseHHMM(state.settings.openingTime);
    var close = parseHHMM(state.settings.closingTime);
    if (open === null || close === null) return false;
    var now = nowHHMM(at || new Date());
    if (now === null) return false;
    return now >= open && now < close;
  }

  function setShopOverride(state, mode, userName) {
    var next = mode === 'FORCE_OPEN' || mode === 'FORCE_CLOSED' ? mode : 'NONE';
    state.settings.manualOverride = next;
    state.settings.overrideDate = next === 'NONE' ? '' : todayKey();
    if (next === 'FORCE_OPEN') {
      logHistory(state, 'OPEN_SHOP', 'Shop opened manually for today', userName);
    }
    if (next === 'FORCE_CLOSED') {
      logHistory(state, 'CLOSE_SHOP', 'Shop closed manually for today', userName);
    }
    save(state);
    return next;
  }

  function setShopHours(state, openingTime, closingTime) {
    var open = parseHHMM(openingTime);
    var close = parseHHMM(closingTime);
    if (open === null || close === null || close <= open) throw new Error('INVALID_HOURS');
    state.settings.openingTime = openingTime;
    state.settings.closingTime = closingTime;
    save(state);
    return true;
  }

  /* ------------------------------------------------------------ mutations */
  function findProduct(state, id) {
    return state.products.filter(function (product) {
      return product.id === id;
    })[0] || null;
  }

  function logHistory(state, type, details, userName, productId, ownerOnly) {
    if (!Array.isArray(state.history)) state.history = [];
    state.history.unshift({
      id: 'h-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      at: new Date().toISOString(),
      type: type,
      productId: productId || null,
      userName: userName || state.settings.ownerName,
      details: details || '',
      ownerOnly: ownerOnly || ''
    });
    if (state.history.length > 500) state.history.length = 500;
  }

  /**
   * History for a role. Owner sees every row including ownerOnly details;
   * Seller sees only her own rows with ownerOnly stripped.
   */
  function historyFor(state, role, userName) {
    var rows = (state.history || []).slice().sort(function (a, b) {
      return new Date(b.at) - new Date(a.at);
    });
    if (role !== 'seller') return rows;
    return rows
      .filter(function (entry) {
        return entry.userName === userName;
      })
      .map(function (entry) {
        return {
          id: entry.id,
          at: entry.at,
          type: entry.type,
          productId: entry.productId,
          userName: entry.userName,
          details: entry.details
        };
      });
  }

  function restock(state, productId, qty, ref, userName) {
    var product = findProduct(state, productId);
    if (!product || product.isDeleted) throw new Error('PRODUCT_NOT_FOUND');

    var amount = Math.round(Number(qty));
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('INVALID_QTY');

    product.qty += amount;
    product.updatedAt = new Date().toISOString();
    logHistory(state, 'ADD_QUANTITY',
      'Added ' + amount + ' ' + label(product) +
        (ref ? ' · ' + String(ref).toUpperCase() : ''),
      userName, product.id);
    save(state);
    return product;
  }

  function sell(state, productId, qty, userName) {
    if (!isShopOpen(state)) return { error: 'CLOSED' };

    var product = findProduct(state, productId);
    if (!product || product.isDeleted) return { error: 'DELETED' };

    var amount = Math.round(Number(qty));
    if (!Number.isFinite(amount) || amount <= 0) return { error: 'QTY' };
    if (amount > product.qty) return { error: 'STOCK', left: product.qty };

    var sale = {
      id: 'sale-' + Date.now().toString(36),
      at: new Date().toISOString(),
      productId: product.id,
      productName: label(product),
      qty: amount,
      priceAtSale: product.price,
      costAtSale: product.cost,
      total: product.price * amount,
      profit: (product.price - product.cost) * amount,
      soldBy: userName || state.settings.ownerName
    };

    state.sales.unshift(sale);
    product.qty -= amount;
    product.updatedAt = sale.at;
    logHistory(state, 'SALE',
      'Sold ' + amount + ' ' + label(product) + ' · ' + sale.total + ' FCFA',
      sale.soldBy, product.id,
      'Profit ' + sale.profit + ' FCFA · cost ' + sale.costAtSale + ' FCFA each');
    save(state);
    return { sale: sale };
  }

  function addProduct(state, input) {
    var name = normalizeName(input.name);
    var brand = normalizeBrand(input.brand);
    var existing = findDuplicate(state.products, name, brand);
    if (existing) return { duplicate: existing };

    var qty = Math.max(0, Math.round(Number(input.qty) || 0));
    var now = new Date().toISOString();
    var product = {
      id: 'prd-' + Date.now().toString(36),
      name: name,
      brand: brand,
      unit: input.unit || 'piece',
      sku: nextProductId(name, brand, state.products),
      cost: Math.round(Number(input.cost) || 0),
      price: Math.round(Number(input.price) || 0),
      qty: qty,
      isDeleted: false,
      dateAdded: now,
      updatedAt: now
    };

    state.products.push(product);
    logHistory(state, 'ADD_PRODUCT',
      'Added ' + label(product) + ' · ' + product.sku, input.userName, product.id);
    if (qty > 0) {
      logHistory(state, 'ADD_QUANTITY',
        'Opening stock: ' + qty + ' ' + label(product), input.userName, product.id);
    }
    save(state);
    return { product: product };
  }

  function mergeInto(state, product, qty, ref, userName) {
    var amount = Math.max(0, Math.round(Number(qty) || 0));
    if (!amount) return product;
    product.qty += amount;
    product.updatedAt = new Date().toISOString();
    logHistory(state, 'ADD_QUANTITY',
      'Added ' + amount + ' ' + label(product) + (ref ? ' · ' + ref : ''),
      userName, product.id);
    save(state);
    return product;
  }

  function updateProduct(state, id, input) {
    var product = findProduct(state, id);
    if (!product || product.isDeleted) throw new Error('PRODUCT_NOT_FOUND');

    var name = normalizeName(input.name);
    var brand = normalizeBrand(input.brand);
    var existing = findDuplicate(state.products, name, brand, product.id);
    if (existing) return { duplicate: existing };

    var oldPrice = product.price;
    var oldCost = product.cost;
    var addQty = Math.max(0, Math.round(Number(input.addQty) || 0));

    product.name = name;
    product.brand = brand;
    product.unit = input.unit || product.unit;
    product.price = Math.round(Number(input.price) || 0);
    product.cost = Math.round(Number(input.cost) || 0);
    product.updatedAt = new Date().toISOString();

    if (addQty > 0) {
      product.qty += addQty;
      logHistory(state, 'ADD_QUANTITY',
        'Added ' + addQty + ' ' + label(product), input.userName, product.id);
    }
    if (product.price !== oldPrice) {
      logHistory(state, 'PRICE_CHANGE',
        'Price ' + oldPrice + ' → ' + product.price + ' FCFA', input.userName, product.id);
    }
    if (product.cost !== oldCost) {
      logHistory(state, 'COST_CHANGE',
        'Cost changed for ' + label(product), input.userName, product.id,
        'Cost ' + oldCost + ' → ' + product.cost + ' FCFA');
    }

    save(state);
    return { product: product };
  }

  function deleteProduct(state, id, userName) {
    var product = findProduct(state, id);
    if (!product) throw new Error('PRODUCT_NOT_FOUND');
    product.isDeleted = true;
    product.updatedAt = new Date().toISOString();
    logHistory(state, 'DELETE',
      'Owner deleted ' + label(product), userName, product.id,
      'Qty was ' + product.qty);
    save(state);
    return product;
  }

  /* ------------------------------------------------------------ PIN + users */
  var PIN_ITERATIONS = 120000;

  function pinError(code) {
    var error = new Error(code);
    error.code = code;
    return error;
  }

  function newSalt() {
    var bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    return window.btoa(String.fromCharCode.apply(null, bytes));
  }

  /* 4–8 digits, no repeated digit and no straight sequence (1234 / 4321). */
  function validatePin(pin) {
    var value = String(pin == null ? '' : pin).trim();
    if (!/^[0-9]{4,8}$/.test(value)) return 'PIN_LENGTH';
    if (/^(\d)\1+$/.test(value)) return 'PIN_WEAK';

    var ascending = true;
    var descending = true;
    for (var i = 1; i < value.length; i += 1) {
      var diff = Number(value[i]) - Number(value[i - 1]);
      if (diff !== 1) ascending = false;
      if (diff !== -1) descending = false;
    }
    if (ascending || descending) return 'PIN_WEAK';
    return '';
  }

  async function hashPin(pin, salt, iterations) {
    if (!window.crypto || !window.crypto.subtle) throw pinError('CRYPTO_UNAVAILABLE');
    var encoder = new window.TextEncoder();
    var saltBytes = Uint8Array.from(window.atob(salt), function (char) {
      return char.charCodeAt(0);
    });
    var key = await window.crypto.subtle.importKey(
      'raw', encoder.encode(String(pin)), 'PBKDF2', false, ['deriveBits']
    );
    var bits = await window.crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt: saltBytes, iterations: iterations || PIN_ITERATIONS, hash: 'SHA-256' },
      key, 256
    );
    return window.btoa(String.fromCharCode.apply(null, new Uint8Array(bits)));
  }

  async function setPin(user, pin) {
    var salt = newSalt();
    user.pinSalt = salt;
    user.pinIterations = PIN_ITERATIONS;
    user.pinHash = await hashPin(pin, salt, PIN_ITERATIONS);
    user.pinVersion = (user.pinVersion || 0) + 1;
    return user;
  }

  async function verifyPin(user, pin) {
    if (!user || !user.pinHash || !user.pinSalt) return false;
    var hash = await hashPin(pin, user.pinSalt, user.pinIterations || PIN_ITERATIONS);
    return hash === user.pinHash;
  }

  function owningUser(state) {
    return state.users.filter(function (user) {
      return user.role === 'OWNER';
    })[0] || null;
  }

  function sellerUser(state) {
    return state.users.filter(function (user) {
      return user.role === 'SELLER';
    })[0] || null;
  }

  function assertOwner(role) {
    if (role !== 'owner') throw pinError('FORBIDDEN');
  }

  /* --------------------------------------------- Screen 8 (three controls) */
  async function saveShopHours(state, openingTime, closingTime, role) {
    assertOwner(role);
    try {
      setShopHours(state, openingTime, closingTime);
    } catch (error) {
      throw pinError('HOURS_INVALID');
    }
    return state.settings;
  }

  async function createSeller(state, input) {
    assertOwner(input.role);
    if (sellerUser(state)) throw pinError('SELLER_EXISTS');

    var name = normalizeName(input.name);
    if (!name) throw pinError('NAME_REQUIRED');

    var username = normalizeName(input.username).toLowerCase();
    if (!/^[a-z0-9._-]{3,20}$/.test(username)) throw pinError('USERNAME_INVALID');
    var taken = state.users.some(function (user) {
      return String(user.username || '').toLowerCase() === username;
    });
    if (taken) throw pinError('USERNAME_TAKEN');

    var problem = validatePin(input.pin);
    if (problem) throw pinError(problem);

    var user = {
      id: 'user-seller',
      name: name,
      role: 'SELLER',
      username: username,
      pinHash: '',
      pinSalt: '',
      pinIterations: PIN_ITERATIONS,
      pinVersion: 1,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    await setPin(user, input.pin);
    state.users.push(user);
    state.settings.sellerName = name;
    save(state);
    return user;
  }

  async function resetSellerPin(state, input) {
    assertOwner(input.role);
    var seller = sellerUser(state);
    if (!seller) throw pinError('NO_SELLER');

    var problem = validatePin(input.pin);
    if (problem) throw pinError(problem);

    await setPin(seller, input.pin);
    save(state);
    return seller;
  }

  async function setOwnerPin(state, input) {
    assertOwner(input.role);
    var owner = owningUser(state);
    if (!owner) throw pinError('NO_OWNER');

    if (owner.pinHash) {
      if (!input.currentPin) throw pinError('CURRENT_REQUIRED');
      var valid = await verifyPin(owner, input.currentPin);
      if (!valid) throw pinError('CURRENT_WRONG');
    }

    var problem = validatePin(input.pin);
    if (problem) throw pinError(problem);

    await setPin(owner, input.pin);
    save(state);
    return owner;
  }

  window.MomoData = {
    STORAGE_KEY: STORAGE_KEY,
    SEED_VERSION: SEED_VERSION,
    LOW_STOCK_THRESHOLD: LOW_STOCK_THRESHOLD,
    TIME_ZONE: TIME_ZONE,
    UNITS: UNITS,
    seed: seed,
    state: state,
    save: save,
    reset: reset,
    computeStats: computeStats,
    salesToday: salesToday,
    historyFor: historyFor,
    watDateKey: watDateKey,
    watTimeString: watTimeString,
    todayKey: todayKey,
    parseHHMM: parseHHMM,
    isShopOpen: isShopOpen,
    setShopOverride: setShopOverride,
    setShopHours: setShopHours,
    label: label,
    normalizeName: normalizeName,
    normalizeBrand: normalizeBrand,
    duplicateKey: duplicateKey,
    nextProductId: nextProductId,
    findDuplicate: findDuplicate,
    restock: restock,
    sell: sell,
    addProduct: addProduct,
    mergeInto: mergeInto,
    updateProduct: updateProduct,
    deleteProduct: deleteProduct,
    PIN_ITERATIONS: PIN_ITERATIONS,
    validatePin: validatePin,
    verifyPin: verifyPin,
    owningUser: owningUser,
    sellerUser: sellerUser,
    saveShopHours: saveShopHours,
    createSeller: createSeller,
    resetSellerPin: resetSellerPin,
    setOwnerPin: setOwnerPin
  };
})(window);
