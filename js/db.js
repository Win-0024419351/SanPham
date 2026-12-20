(function () {
    "use strict";

    var DB_STORAGE_KEY = "TapHoaShop_DB_v1";
    var IDB_NAME = "TapHoaShop_Images";
    var IDB_VERSION = 1;
    var IDB_STORE = "images";
    var SEED_URL = "./data/seed.json";

    var memoryImageCache = {};
    var idbPromise = null;
    var initPromise = null;

    function clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function openImageDB() {
        if (idbPromise) return idbPromise;
        idbPromise = new Promise(function (resolve) {
            if (!("indexedDB" in window)) {
                resolve(null);
                return;
            }
            try {
                var req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
                req.onupgradeneeded = function (e) {
                    var db = e.target.result;
                    if (!db.objectStoreNames.contains(IDB_STORE)) {
                        db.createObjectStore(IDB_STORE);
                    }
                };
                req.onsuccess = function (e) {
                    resolve(e.target.result);
                };
                req.onerror = function () {
                    resolve(null);
                };
            } catch (err) {
                resolve(null);
            }
        });
        return idbPromise;
    }

    function idbPut(key, dataUrl) {
        memoryImageCache[key] = dataUrl;
        return openImageDB().then(function (db) {
            if (!db) return false;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, "readwrite");
                    tx.objectStore(IDB_STORE).put(dataUrl, key);
                    tx.oncomplete = function () { resolve(true); };
                    tx.onerror = function () { resolve(false); };
                } catch (e) {
                    resolve(false);
                }
            });
        });
    }

    function idbGet(key) {
        if (memoryImageCache[key]) {
            return Promise.resolve(memoryImageCache[key]);
        }
        return openImageDB().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, "readonly");
                    var req = tx.objectStore(IDB_STORE).get(key);
                    req.onsuccess = function () {
                        if (req.result) {
                            memoryImageCache[key] = req.result;
                        }
                        resolve(req.result || null);
                    };
                    req.onerror = function () { resolve(null); };
                } catch (e) {
                    resolve(null);
                }
            });
        });
    }

    function idbDelete(key) {
        delete memoryImageCache[key];
        return openImageDB().then(function (db) {
            if (!db) return;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, "readwrite");
                    tx.objectStore(IDB_STORE).delete(key);
                    tx.oncomplete = function () { resolve(); };
                    tx.onerror = function () { resolve(); };
                } catch (e) {
                    resolve();
                }
            });
        });
    }

    function idbGetAll() {
        return openImageDB().then(function (db) {
            if (!db) return {};
            return new Promise(function (resolve) {
                var result = {};
                try {
                    var tx = db.transaction(IDB_STORE, "readonly");
                    var store = tx.objectStore(IDB_STORE);
                    var req = store.openCursor();
                    req.onsuccess = function (e) {
                        var cursor = e.target.result;
                        if (cursor) {
                            result[String(cursor.key)] = cursor.value;
                            memoryImageCache[String(cursor.key)] = cursor.value;
                            cursor.continue();
                        } else {
                            resolve(result);
                        }
                    };
                    req.onerror = function () { resolve(result); };
                } catch (e) {
                    resolve(result);
                }
            });
        });
    }

    function idbClear() {
        memoryImageCache = {};
        return openImageDB().then(function (db) {
            if (!db) return;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(IDB_STORE, "readwrite");
                    tx.objectStore(IDB_STORE).clear();
                    tx.oncomplete = function () { resolve(); };
                    tx.onerror = function () { resolve(); };
                } catch (e) {
                    resolve();
                }
            });
        });
    }

    function readRawDB() {
        try {
            var raw = window.localStorage.getItem(DB_STORAGE_KEY);
            if (!raw) return null;
            var parsed = JSON.parse(raw);
            if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) {
                return null;
            }
            return parsed;
        } catch (e) {
            return null;
        }
    }

    function writeRawDB(data) {
        try {
            window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(data));
            window.dispatchEvent(new CustomEvent("taphoa:dbchange"));
            return true;
        } catch (e) {
            console.error("Không thể lưu localStorage:", e);
            return false;
        }
    }

    function nextId(list, key) {
        var max = 0;
        (list || []).forEach(function (row) {
            var val = parseInt(row[key], 10) || 0;
            if (val > max) max = val;
        });
        return max + 1;
    }

    function ensureSeedShape(data) {
        return {
            version: data && data.version ? data.version : 1,
            categories: Array.isArray(data && data.categories) ? data.categories : [],
            products: Array.isArray(data && data.products) ? data.products : [],
            customers: Array.isArray(data && data.customers) ? data.customers : [],
            orders: Array.isArray(data && data.orders) ? data.orders : [],
            order_items: Array.isArray(data && data.order_items) ? data.order_items : []
        };
    }

    function fetchSeed() {
        return fetch(SEED_URL)
            .then(function (res) {
                if (!res.ok) throw new Error("Không tải được dữ liệu mẫu (" + res.status + ")");
                return res.json();
            })
            .then(ensureSeedShape);
    }

    // Nén & thu nhỏ ảnh upload để tiết kiệm bộ nhớ điện thoại
    function compressImageFile(file, maxSize, quality) {
        maxSize = maxSize || 640;
        quality = quality || 0.82;
        return new Promise(function (resolve, reject) {
            var reader = new FileReader();
            reader.onerror = function () { reject(new Error("Không đọc được file ảnh.")); };
            reader.onload = function (e) {
                var dataUrl = e.target.result;
                var img = new Image();
                img.onerror = function () { resolve(dataUrl); };
                img.onload = function () {
                    var w = img.width;
                    var h = img.height;
                    if (w > maxSize || h > maxSize) {
                        var ratio = Math.min(maxSize / w, maxSize / h);
                        w = Math.round(w * ratio);
                        h = Math.round(h * ratio);
                    }
                    try {
                        var canvas = document.createElement("canvas");
                        canvas.width = w;
                        canvas.height = h;
                        var ctx = canvas.getContext("2d");
                        ctx.fillStyle = "#ffffff";
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        var mime = "image/jpeg";
                        if (file.type === "image/png" || file.type === "image/webp") {
                            mime = "image/webp";
                        }
                        var out = canvas.toDataURL(mime, quality);
                        // Nếu trình duyệt không hỗ trợ webp canvas, fallback sang jpeg
                        if (out.indexOf("data:image/webp") !== 0 && mime === "image/webp") {
                            out = canvas.toDataURL("image/jpeg", quality);
                        }
                        resolve(out);
                    } catch (err) {
                        resolve(dataUrl);
                    }
                };
                img.src = dataUrl;
            };
            reader.readAsDataURL(file);
        });
    }

    function pad2(n) {
        return n < 10 ? "0" + n : String(n);
    }

    function nowSqlString() {
        var d = new Date();
        return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) +
            " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds());
    }

    var TapHoaDB = {
        init: function () {
            if (initPromise) return initPromise;
            initPromise = (function () {
                var existing = readRawDB();
                if (existing) {
                    return idbGetAll().then(function () {
                        return ensureSeedShape(existing);
                    });
                }
                return fetchSeed().then(function (seed) {
                    writeRawDB(seed);
                    return seed;
                });
            })();
            return initPromise;
        },

        getAll: function () {
            var data = readRawDB();
            return ensureSeedShape(data || {});
        },

        // ---------- ẢNH SẢN PHẨM ----------
        saveUploadedImage: function (file) {
            return compressImageFile(file, 640, 0.82).then(function (dataUrl) {
                var key = "sp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8);
                return idbPut(key, dataUrl).then(function (savedToIdb) {
                    if (savedToIdb) {
                        return "idb:" + key;
                    }
                    // Fallback trực tiếp DataURL nếu không có IndexedDB
                    return dataUrl;
                });
            });
        },

        resolveImageUrl: function (imageUrl) {
            var raw = String(imageUrl || "").trim();
            if (!raw) return "./hinh_anh/no-image.svg";
            if (raw.indexOf("idb:") === 0) {
                var key = raw.slice(4);
                return memoryImageCache[key] || "./hinh_anh/no-image.svg";
            }
            if (/^(https?:|data:|blob:|\.?\/)/i.test(raw)) {
                return raw;
            }
            return "./hinh_anh/" + raw;
        },

        hydrateImages: function (root) {
            var scope = root || document;
            var imgs = scope.querySelectorAll("img[data-img-ref]");
            imgs.forEach(function (img) {
                var ref = img.getAttribute("data-img-ref") || "";
                if (ref.indexOf("idb:") === 0) {
                    var key = ref.slice(4);
                    if (memoryImageCache[key]) {
                        img.src = memoryImageCache[key];
                    } else {
                        idbGet(key).then(function (dataUrl) {
                            if (dataUrl) img.src = dataUrl;
                        });
                    }
                }
            });
        },

        getImageDataUrlAsync: function (imageUrl) {
            var raw = String(imageUrl || "").trim();
            if (raw.indexOf("idb:") === 0) {
                return idbGet(raw.slice(4)).then(function (url) {
                    return url || "./hinh_anh/no-image.svg";
                });
            }
            return Promise.resolve(TapHoaDB.resolveImageUrl(raw));
        },

        // ---------- LOẠI HÀNG (CATEGORIES) ----------
        getCategories: function () {
            var db = TapHoaDB.getAll();
            var countMap = {};
            db.products.forEach(function (p) {
                var cid = Number(p.category_id) || 0;
                countMap[cid] = (countMap[cid] || 0) + 1;
            });
            return db.categories
                .slice()
                .sort(function (a, b) { return (a.category_id || 0) - (b.category_id || 0); })
                .map(function (c) {
                    return {
                        category_id: Number(c.category_id),
                        fullname: String(c.fullname || ""),
                        description: String(c.description || ""),
                        product_count: countMap[Number(c.category_id)] || 0
                    };
                });
        },

        addCategory: function (payload) {
            var db = TapHoaDB.getAll();
            var name = String(payload.fullname || "").trim();
            if (!name) throw new Error("Tên loại hàng không được để trống.");
            var newCat = {
                category_id: nextId(db.categories, "category_id"),
                fullname: name,
                description: String(payload.description || "").trim()
            };
            db.categories.push(newCat);
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return newCat;
        },

        updateCategory: function (id, payload) {
            var db = TapHoaDB.getAll();
            var cid = Number(id);
            var idx = db.categories.findIndex(function (c) { return Number(c.category_id) === cid; });
            if (idx === -1) throw new Error("Không tìm thấy loại hàng cần sửa.");
            var name = String(payload.fullname || "").trim();
            if (!name) throw new Error("Tên loại hàng không được để trống.");
            db.categories[idx].fullname = name;
            db.categories[idx].description = String(payload.description || "").trim();
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return db.categories[idx];
        },

        deleteCategory: function (id) {
            var db = TapHoaDB.getAll();
            var cid = Number(id);
            var usedCount = db.products.filter(function (p) { return Number(p.category_id) === cid; }).length;
            if (usedCount > 0) {
                throw new Error("Không thể xóa vì đang có " + usedCount + " sản phẩm thuộc loại hàng này.");
            }
            var before = db.categories.length;
            db.categories = db.categories.filter(function (c) { return Number(c.category_id) !== cid; });
            if (db.categories.length === before) throw new Error("Không tìm thấy loại hàng.");
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return true;
        },

        // ---------- SẢN PHẨM (PRODUCTS) ----------
        getProducts: function (filter) {
            var db = TapHoaDB.getAll();
            var catMap = {};
            db.categories.forEach(function (c) {
                catMap[Number(c.category_id)] = String(c.fullname || "");
            });

            var list = db.products.map(function (p) {
                return {
                    product_id: Number(p.product_id),
                    category_id: Number(p.category_id) || 0,
                    category_name: catMap[Number(p.category_id)] || "Chưa phân loại",
                    fullname: String(p.fullname || ""),
                    description: String(p.description || ""),
                    price: Number(p.price) || 0,
                    stock_quantity: Number(p.stock_quantity) || 0,
                    image_url: String(p.image_url || "")
                };
            });

            if (filter) {
                var kw = String(filter.keyword || "").trim().toLowerCase();
                var cid = Number(filter.categoryId) || 0;
                if (kw) {
                    list = list.filter(function (p) {
                        return p.fullname.toLowerCase().indexOf(kw) !== -1 ||
                            p.description.toLowerCase().indexOf(kw) !== -1 ||
                            p.category_name.toLowerCase().indexOf(kw) !== -1;
                    });
                }
                if (cid > 0) {
                    list = list.filter(function (p) { return p.category_id === cid; });
                }
            }

            list.sort(function (a, b) { return b.product_id - a.product_id; });
            return list;
        },

        getProductById: function (id) {
            var pid = Number(id);
            return TapHoaDB.getProducts().find(function (p) { return p.product_id === pid; }) || null;
        },

        addProduct: function (payload) {
            var db = TapHoaDB.getAll();
            var newProd = {
                product_id: nextId(db.products, "product_id"),
                category_id: Number(payload.category_id) || 0,
                fullname: String(payload.fullname || "").trim(),
                description: String(payload.description || "").trim(),
                price: Number(payload.price) || 0,
                stock_quantity: Math.max(0, parseInt(payload.stock_quantity, 10) || 0),
                image_url: String(payload.image_url || "no-image.svg").trim()
            };
            db.products.push(newProd);
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy. Hãy thử xuất sao lưu và dọn ảnh cũ.");
            return newProd;
        },

        updateProduct: function (id, payload) {
            var db = TapHoaDB.getAll();
            var pid = Number(id);
            var idx = db.products.findIndex(function (p) { return Number(p.product_id) === pid; });
            if (idx === -1) throw new Error("Không tìm thấy sản phẩm cần cập nhật.");
            var oldImg = String(db.products[idx].image_url || "");
            var newImg = payload.image_url ? String(payload.image_url).trim() : oldImg;

            db.products[idx].category_id = Number(payload.category_id) || 0;
            db.products[idx].fullname = String(payload.fullname || "").trim();
            db.products[idx].description = String(payload.description || "").trim();
            db.products[idx].price = Number(payload.price) || 0;
            db.products[idx].stock_quantity = Math.max(0, parseInt(payload.stock_quantity, 10) || 0);
            db.products[idx].image_url = newImg || "no-image.svg";

            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            if (oldImg && oldImg !== newImg && oldImg.indexOf("idb:") === 0) {
                idbDelete(oldImg.slice(4));
            }
            return db.products[idx];
        },

        deleteProduct: function (id) {
            var db = TapHoaDB.getAll();
            var pid = Number(id);
            var target = db.products.find(function (p) { return Number(p.product_id) === pid; });
            if (!target) throw new Error("Không tìm thấy sản phẩm cần xóa.");
            db.products = db.products.filter(function (p) { return Number(p.product_id) !== pid; });
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            if (target.image_url && String(target.image_url).indexOf("idb:") === 0) {
                idbDelete(String(target.image_url).slice(4));
            }
            return true;
        },

        // ---------- KHÁCH HÀNG & HÓA ĐƠN ----------
        getCustomers: function () {
            return TapHoaDB.getAll().customers.slice();
        },

        getOrders: function () {
            var db = TapHoaDB.getAll();
            var prodMap = {};
            db.products.forEach(function (p) {
                prodMap[Number(p.product_id)] = p.fullname;
            });

            var itemsByOrder = {};
            db.order_items.forEach(function (it) {
                var oid = Number(it.order_id);
                if (!itemsByOrder[oid]) itemsByOrder[oid] = [];
                itemsByOrder[oid].push({
                    order_item_id: Number(it.order_item_id),
                    product_id: Number(it.product_id),
                    product_name: it.product_name || prodMap[Number(it.product_id)] || ("SP #" + it.product_id),
                    quantity: Number(it.quantity) || 0,
                    price_at_time: Number(it.price_at_time) || 0
                });
            });

            return db.orders
                .slice()
                .sort(function (a, b) { return (Number(b.order_id) || 0) - (Number(a.order_id) || 0); })
                .map(function (o) {
                    return Object.assign({}, o, {
                        order_id: Number(o.order_id),
                        total_amount: Number(o.total_amount) || 0,
                        items: itemsByOrder[Number(o.order_id)] || []
                    });
                });
        },

        createOrder: function (cartItems, meta) {
            meta = meta || {};
            if (!Array.isArray(cartItems) || cartItems.length === 0) {
                throw new Error("Giỏ hàng đang trống.");
            }
            var db = TapHoaDB.getAll();
            var prodIndexMap = {};
            db.products.forEach(function (p, i) {
                prodIndexMap[Number(p.product_id)] = i;
            });

            var validLines = [];
            var totalAmount = 0;

            cartItems.forEach(function (item) {
                var pid = Number(item.id);
                var pIdx = prodIndexMap[pid];
                if (pIdx === undefined) return;
                var prod = db.products[pIdx];
                var stock = Math.max(0, parseInt(prod.stock_quantity, 10) || 0);
                var qty = parseInt(item.qty, 10) || 0;
                if (qty <= 0 || stock <= 0) return;
                if (qty > stock) qty = stock;
                var price = Number(prod.price) || 0;
                validLines.push({
                    productIndex: pIdx,
                    product_id: pid,
                    product_name: prod.fullname,
                    quantity: qty,
                    price_at_time: price
                });
                totalAmount += price * qty;
            });

            if (validLines.length === 0) {
                throw new Error("Không có sản phẩm còn hàng hợp lệ để lập hóa đơn.");
            }

            // Trừ tồn kho
            validLines.forEach(function (line) {
                var p = db.products[line.productIndex];
                p.stock_quantity = Math.max(0, (parseInt(p.stock_quantity, 10) || 0) - line.quantity);
            });

            var fullname = String(meta.fullname || "").trim() || "Khách lẻ";
            var phone = String(meta.phone || "").trim();
            var address = String(meta.address || "").trim() || "Mua tại quầy";
            var note = String(meta.note || "").trim();
            var status = String(meta.status || "Delivered").trim();

            var customerId = null;
            if (phone) {
                var foundCustomer = db.customers.find(function (c) { return String(c.phone || "").trim() === phone; });
                if (foundCustomer) {
                    customerId = foundCustomer.customer_id;
                } else if (fullname !== "Khách lẻ") {
                    customerId = nextId(db.customers, "customer_id");
                    db.customers.push({
                        customer_id: customerId,
                        fullname: fullname,
                        phone: phone,
                        email: "",
                        address: address
                    });
                }
            }

            var newOrderId = nextId(db.orders, "order_id");
            var newOrder = {
                order_id: newOrderId,
                customer_id: customerId,
                total_amount: totalAmount,
                status: status,
                shipping_address: address,
                orderdate: nowSqlString(),
                fullname: fullname,
                phone_number: phone,
                note: note
            };
            db.orders.push(newOrder);

            var nextItemId = nextId(db.order_items, "order_item_id");
            validLines.forEach(function (line) {
                db.order_items.push({
                    order_item_id: nextItemId++,
                    order_id: newOrderId,
                    product_id: line.product_id,
                    product_name: line.product_name,
                    quantity: line.quantity,
                    price_at_time: line.price_at_time
                });
            });

            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return newOrder;
        },

        updateOrderStatus: function (orderId, newStatus) {
            var db = TapHoaDB.getAll();
            var oid = Number(orderId);
            var idx = db.orders.findIndex(function (o) { return Number(o.order_id) === oid; });
            if (idx === -1) throw new Error("Không tìm thấy hóa đơn.");
            db.orders[idx].status = String(newStatus || "Delivered");
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return db.orders[idx];
        },

        deleteOrder: function (orderId) {
            var db = TapHoaDB.getAll();
            var oid = Number(orderId);
            db.orders = db.orders.filter(function (o) { return Number(o.order_id) !== oid; });
            db.order_items = db.order_items.filter(function (it) { return Number(it.order_id) !== oid; });
            if (!writeRawDB(db)) throw new Error("Bộ nhớ trình duyệt đã đầy.");
            return true;
        },

        // ---------- THỐNG KÊ ----------
        getStats: function () {
            var db = TapHoaDB.getAll();
            var totalStock = 0;
            var inventoryValue = 0;
            db.products.forEach(function (p) {
                var q = Math.max(0, parseInt(p.stock_quantity, 10) || 0);
                var pr = Number(p.price) || 0;
                totalStock += q;
                inventoryValue += q * pr;
            });
            return {
                productsCount: db.products.length,
                categoriesCount: db.categories.length,
                ordersCount: db.orders.length,
                customersCount: db.customers.length,
                totalStock: totalStock,
                inventoryValue: inventoryValue
            };
        },

        // ---------- SAO LƯU / KHÔI PHỤC / RESET ----------
        exportBackup: function () {
            var db = clone(TapHoaDB.getAll());
            return idbGetAll().then(function (images) {
                return {
                    app: "Tạp Hoá 24H PWA",
                    exportedAt: new Date().toISOString(),
                    data: db,
                    images: images
                };
            });
        },

        importBackup: function (backupObj) {
            if (!backupObj || !backupObj.data || !Array.isArray(backupObj.data.products) || !Array.isArray(backupObj.data.categories)) {
                throw new Error("Tệp sao lưu không đúng định dạng Tạp Hoá 24H.");
            }
            var data = ensureSeedShape(backupObj.data);
            var images = backupObj.images && typeof backupObj.images === "object" ? backupObj.images : {};
            return idbClear().then(function () {
                var tasks = Object.keys(images).map(function (key) {
                    return idbPut(key, images[key]);
                });
                return Promise.all(tasks);
            }).then(function () {
                if (!writeRawDB(data)) {
                    throw new Error("Không thể ghi dữ liệu vào bộ nhớ trình duyệt.");
                }
                return data;
            });
        },

        resetToSeed: function () {
            return fetchSeed().then(function (seed) {
                return idbClear().then(function () {
                    writeRawDB(seed);
                    return seed;
                });
            });
        }
    };

    window.TapHoaDB = TapHoaDB;
})();
