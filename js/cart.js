(function () {
    "use strict";

    var CART_STORAGE_KEY = "TapHoaShop_SelectedCart_v1";

    function escapeHtml(str) {
        return String(str || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function readCartMap() {
        try {
            var raw = window.localStorage.getItem(CART_STORAGE_KEY);
            if (!raw) return {};
            var parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" ? parsed : {};
        } catch (e) {
            return {};
        }
    }

    function writeCartMap(map) {
        try {
            window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(map));
        } catch (e) {
            // Bỏ qua nếu trình duyệt chặn localStorage
        }
        Cart.updateBadges();
        try {
            window.dispatchEvent(new CustomEvent("clothesshop:cartchange"));
        } catch (e2) { }
    }

    function formatVND(amount) {
        var num = Number(amount) || 0;
        return Math.round(num).toLocaleString("vi-VN") + " đ";
    }

    function clampQty(qty, stock) {
        var n = parseInt(qty, 10);
        if (isNaN(n) || n < 1) n = 1;
        var maxStock = parseInt(stock, 10);
        if (!isNaN(maxStock) && maxStock > 0 && n > maxStock) {
            n = maxStock;
        }
        return n;
    }

    function resolveImg(ref) {
        if (window.TapHoaDB) {
            return window.TapHoaDB.resolveImageUrl(ref);
        }
        return ref || "./hinh_anh/no-image.svg";
    }

    var Cart = {
        escapeHtml: escapeHtml,
        formatVND: formatVND,
        clampQty: clampQty,

        getMap: function () {
            return readCartMap();
        },

        getItems: function () {
            var map = readCartMap();
            var items = [];
            Object.keys(map).forEach(function (k) {
                var item = map[k];
                if (item && item.id) {
                    items.push(item);
                }
            });
            return items;
        },

        getItem: function (id) {
            var map = readCartMap();
            return map[String(id)] || null;
        },

        setItem: function (item) {
            if (!item || !item.id) return;
            var map = readCartMap();
            var key = String(item.id);
            var stock = parseInt(item.stock, 10);
            if (isNaN(stock)) stock = 0;
            map[key] = {
                id: parseInt(item.id, 10),
                name: String(item.name || ""),
                price: Number(item.price) || 0,
                qty: clampQty(item.qty, stock),
                stock: stock,
                image: String(item.image || ""),
                category: String(item.category || "")
            };
            writeCartMap(map);
        },

        updateQty: function (id, qty) {
            var map = readCartMap();
            var key = String(id);
            if (!map[key]) return;
            map[key].qty = clampQty(qty, map[key].stock);
            writeCartMap(map);
        },

        removeItem: function (id) {
            var map = readCartMap();
            delete map[String(id)];
            writeCartMap(map);
        },

        clear: function () {
            writeCartMap({});
        },

        // Đồng bộ lại giá và tồn kho của giỏ hàng với TapHoaDB khi sản phẩm vừa được sửa/xóa/bán
        reconcileWithDB: function () {
            if (!window.TapHoaDB) return;
            var map = readCartMap();
            var changed = false;
            Object.keys(map).forEach(function (k) {
                var prod = window.TapHoaDB.getProductById(k);
                if (!prod || prod.stock_quantity <= 0) {
                    delete map[k];
                    changed = true;
                } else {
                    var item = map[k];
                    var newQty = clampQty(item.qty, prod.stock_quantity);
                    if (
                        item.name !== prod.fullname ||
                        item.price !== prod.price ||
                        item.stock !== prod.stock_quantity ||
                        item.qty !== newQty ||
                        item.image !== prod.image_url ||
                        item.category !== prod.category_name
                    ) {
                        item.name = prod.fullname;
                        item.price = prod.price;
                        item.stock = prod.stock_quantity;
                        item.qty = newQty;
                        item.image = prod.image_url;
                        item.category = prod.category_name;
                        changed = true;
                    }
                }
            });
            if (changed) {
                writeCartMap(map);
            }
        },

        getSummary: function () {
            var items = Cart.getItems();
            var totalQty = 0;
            var totalAmount = 0;
            items.forEach(function (item) {
                var q = Number(item.qty) || 0;
                var p = Number(item.price) || 0;
                totalQty += q;
                totalAmount += q * p;
            });
            return {
                lineCount: items.length,
                totalQty: totalQty,
                totalAmount: totalAmount
            };
        },

        updateBadges: function () {
            var summary = Cart.getSummary();
            document.querySelectorAll("[data-cart-badge]").forEach(function (el) {
                if (summary.lineCount > 0) {
                    el.textContent = summary.totalQty > 99 ? "99+" : String(summary.totalQty);
                    el.classList.remove("d-none");
                } else {
                    el.textContent = "0";
                    el.classList.add("d-none");
                }
            });
        },

        bindProductControls: function (rootSelector) {
            var root = rootSelector ? document.querySelector(rootSelector) : document;
            if (!root) return;

            root.addEventListener("change", function (e) {
                var target = e.target;
                if (target.classList.contains("js-select-product")) {
                    var holder = target.closest("[data-product-id]");
                    if (!holder) return;
                    var id = holder.getAttribute("data-product-id");
                    if (target.checked) {
                        var qtyInput = holder.querySelector(".js-qty-input");
                        var qty = qtyInput ? qtyInput.value : 1;
                        Cart.setItem({
                            id: id,
                            name: holder.getAttribute("data-product-name"),
                            price: holder.getAttribute("data-product-price"),
                            qty: qty,
                            stock: holder.getAttribute("data-product-stock"),
                            image: holder.getAttribute("data-product-image"),
                            category: holder.getAttribute("data-product-category")
                        });
                    } else {
                        Cart.removeItem(id);
                    }
                } else if (target.classList.contains("js-qty-input")) {
                    var row = target.closest("[data-product-id]");
                    if (!row) return;
                    var stock = parseInt(row.getAttribute("data-product-stock"), 10);
                    var clamped = clampQty(target.value, stock);
                    target.value = String(clamped);
                    var pid = row.getAttribute("data-product-id");
                    var chk = row.querySelector(".js-select-product");
                    if ((chk && chk.checked) || Cart.getItem(pid)) {
                        Cart.updateQty(pid, clamped);
                    } else {
                        var subtotalEl = row.querySelector(".js-line-subtotal");
                        if (subtotalEl) {
                            var unitPrice = Number(row.getAttribute("data-product-price")) || 0;
                            subtotalEl.textContent = formatVND(unitPrice * clamped);
                        }
                    }
                }
            });

            root.addEventListener("click", function (e) {
                var btn = e.target.closest(".js-qty-minus, .js-qty-plus");
                if (!btn) return;
                e.preventDefault();
                var holder = btn.closest("[data-product-id]");
                if (!holder) return;
                var input = holder.querySelector(".js-qty-input");
                if (!input) return;
                var stock = parseInt(holder.getAttribute("data-product-stock"), 10);
                var current = parseInt(input.value, 10) || 1;
                var next = btn.classList.contains("js-qty-plus") ? current + 1 : current - 1;
                var clamped = clampQty(next, stock);
                input.value = String(clamped);

                var pid = holder.getAttribute("data-product-id");
                var chk = holder.querySelector(".js-select-product");
                if ((chk && chk.checked) || Cart.getItem(pid)) {
                    Cart.updateQty(pid, clamped);
                } else {
                    var subtotalEl = holder.querySelector(".js-line-subtotal");
                    if (subtotalEl) {
                        var unitPrice = Number(holder.getAttribute("data-product-price")) || 0;
                        subtotalEl.textContent = formatVND(unitPrice * clamped);
                    }
                }
            });

            root.addEventListener("keydown", function (e) {
                if ((e.key === "Enter" || e.keyCode === 13) && e.target.classList.contains("js-qty-input")) {
                    e.preventDefault();
                    e.target.blur();
                }
            });
        },

        syncView: function (options) {
            options = options || {};
            var map = readCartMap();
            document.querySelectorAll("[data-product-id]").forEach(function (holder) {
                var pid = holder.getAttribute("data-product-id");
                var item = map[String(pid)];
                var chk = holder.querySelector(".js-select-product");
                var qtyInput = holder.querySelector(".js-qty-input");
                var subtotalEl = holder.querySelector(".js-line-subtotal");
                var toggleBtn = holder.querySelector(".js-toggle-buy-btn");
                var unitPrice = Number(holder.getAttribute("data-product-price")) || 0;

                if (item) {
                    holder.classList.add("product-row-selected", "is-selected");
                    if (chk) chk.checked = true;
                    if (qtyInput && document.activeElement !== qtyInput) {
                        qtyInput.value = String(item.qty);
                    }
                    if (subtotalEl) {
                        subtotalEl.textContent = formatVND(unitPrice * item.qty);
                        subtotalEl.classList.add("text-danger", "fw-bold");
                        subtotalEl.classList.remove("text-muted");
                    }
                    if (toggleBtn) {
                        toggleBtn.innerHTML = '<i class="bi bi-check2-circle me-1"></i>Đã chọn';
                        toggleBtn.classList.remove("btn-outline-primary");
                        toggleBtn.classList.add("btn-primary");
                    }
                } else {
                    holder.classList.remove("product-row-selected", "is-selected");
                    if (chk) chk.checked = false;
                    var curQty = qtyInput ? (parseInt(qtyInput.value, 10) || 1) : 1;
                    if (subtotalEl) {
                        subtotalEl.textContent = formatVND(unitPrice * curQty);
                        subtotalEl.classList.remove("text-danger", "fw-bold");
                        subtotalEl.classList.add("text-muted");
                    }
                    if (toggleBtn) {
                        toggleBtn.innerHTML = '<i class="bi bi-cart-plus me-1"></i>Chọn mua';
                        toggleBtn.classList.add("btn-outline-primary");
                        toggleBtn.classList.remove("btn-primary");
                    }
                }
            });

            var selectAll = document.getElementById("chkSelectAllPage");
            if (selectAll) {
                var pageChecks = document.querySelectorAll(".js-select-product:not(:disabled)");
                var checkedCount = 0;
                pageChecks.forEach(function (c) {
                    if (c.checked) checkedCount++;
                });
                selectAll.checked = pageChecks.length > 0 && checkedCount === pageChecks.length;
                selectAll.indeterminate = checkedCount > 0 && checkedCount < pageChecks.length;
            }

            var summary = Cart.getSummary();
            var bar = document.getElementById("cartStickyBar");
            if (bar) {
                if (summary.lineCount > 0 || options.alwaysShowBar) {
                    bar.classList.remove("d-none");
                    document.body.classList.add("has-cart-bar");
                } else {
                    bar.classList.add("d-none");
                    document.body.classList.remove("has-cart-bar");
                }
            }

            document.querySelectorAll("[data-cart-line-count]").forEach(function (el) {
                el.textContent = String(summary.lineCount);
            });
            document.querySelectorAll("[data-cart-total-qty]").forEach(function (el) {
                el.textContent = String(summary.totalQty);
            });
            document.querySelectorAll("[data-cart-total-amount]").forEach(function (el) {
                el.textContent = formatVND(summary.totalAmount);
            });

            Cart.renderSummaryModal();
            Cart.updateBadges();
        },

        renderSummaryModal: function () {
            var bodyEl = document.getElementById("cartSummaryModalBody");
            if (!bodyEl) return;

            var items = Cart.getItems();
            var summary = Cart.getSummary();

            if (items.length === 0) {
                bodyEl.innerHTML =
                    '<div class="text-center py-4 text-muted">' +
                    '<i class="bi bi-cart-x fs-1 d-block mb-2 opacity-50"></i>' +
                    '<div class="fw-medium">Chưa có sản phẩm nào được chọn mua.</div>' +
                    '<div class="small mt-1">Hãy tick chọn sản phẩm để tính tổng tiền.</div>' +
                    '</div>';
                return;
            }

            var html = '<div class="list-group list-group-flush">';
            items.forEach(function (item) {
                var subtotal = (Number(item.price) || 0) * (Number(item.qty) || 0);
                var imgSrc = resolveImg(item.image);
                html +=
                    '<div class="list-group-item px-0 py-3 d-flex align-items-start gap-2 gap-sm-3">' +
                    '<img src="' + escapeHtml(imgSrc) + '" data-img-ref="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" class="product-thumb flex-shrink-0" style="width:54px;height:54px;" onerror="this.onerror=null;this.src=\'./hinh_anh/no-image.svg\';" />' +
                    '<div class="flex-grow-1 min-w-0">' +
                    '<div class="fw-semibold text-dark text-truncate">' + escapeHtml(item.name) + '</div>' +
                    '<div class="small text-muted">' + formatVND(item.price) + ' / sản phẩm' +
                    (item.stock > 0 ? ' &bull; Tồn: ' + escapeHtml(item.stock) : '') + '</div>' +
                    '<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2">' +
                    '<div class="qty-stepper">' +
                    '<button type="button" class="qty-btn" onclick="window.ClothesShopCart.updateQty(' + item.id + ', ' + (item.qty - 1) + ')" aria-label="Giảm">&minus;</button>' +
                    '<input type="number" class="qty-input" min="1"' + (item.stock > 0 ? ' max="' + item.stock + '"' : '') +
                    ' value="' + item.qty + '" onchange="window.ClothesShopCart.updateQty(' + item.id + ', this.value)" />' +
                    '<button type="button" class="qty-btn" onclick="window.ClothesShopCart.updateQty(' + item.id + ', ' + (item.qty + 1) + ')" aria-label="Tăng">+</button>' +
                    '</div>' +
                    '<div class="fw-bold text-danger">' + formatVND(subtotal) + '</div>' +
                    '</div>' +
                    '</div>' +
                    '<button type="button" class="btn btn-sm btn-outline-danger border-0 flex-shrink-0" title="Bỏ chọn" onclick="window.ClothesShopCart.removeItem(' + item.id + ')">' +
                    '<i class="bi bi-x-lg"></i>' +
                    '</button>' +
                    '</div>';
            });
            html += '</div>';

            html +=
                '<div class="border-top pt-3 mt-2">' +
                '<div class="d-flex justify-content-between small text-muted mb-1">' +
                '<span>Số loại sản phẩm chọn mua:</span>' +
                '<span class="fw-semibold text-dark">' + summary.lineCount + ' loại</span>' +
                '</div>' +
                '<div class="d-flex justify-content-between small text-muted mb-2">' +
                '<span>Tổng số lượng sản phẩm:</span>' +
                '<span class="fw-semibold text-dark">' + summary.totalQty + ' sản phẩm</span>' +
                '</div>' +
                '<div class="d-flex justify-content-between align-items-center mb-3">' +
                '<span class="fw-bold fs-6">Tổng tiền phải trả:</span>' +
                '<span class="fw-bold fs-4 text-danger">' + formatVND(summary.totalAmount) + '</span>' +
                '</div>' +
                '<div class="bg-light border rounded-3 p-3">' +
                '<div class="fw-semibold small mb-2"><i class="bi bi-receipt-cutoff text-primary me-1"></i>Lưu thành hóa đơn &amp; trừ tồn kho (tùy chọn)</div>' +
                '<div class="row g-2">' +
                '<div class="col-12 col-sm-6"><input type="text" id="checkoutCustomerName" class="form-control form-control-sm" placeholder="Tên khách (mặc định: Khách lẻ)" /></div>' +
                '<div class="col-12 col-sm-6"><input type="tel" id="checkoutCustomerPhone" class="form-control form-control-sm" placeholder="Số điện thoại (tùy chọn)" /></div>' +
                '<div class="col-12"><input type="text" id="checkoutNote" class="form-control form-control-sm" placeholder="Ghi chú đơn hàng (tùy chọn)..." /></div>' +
                '</div>' +
                '<div class="d-flex flex-wrap gap-2 mt-2">' +
                '<button type="button" class="btn btn-success btn-sm fw-semibold flex-fill" onclick="window.ClothesShopCart.saveOrderFromModal()">' +
                '<i class="bi bi-check2-square me-1"></i>Chốt &amp; Lưu hóa đơn' +
                '</button>' +
                '</div>' +
                '</div>' +
                '</div>';

            bodyEl.innerHTML = html;
            if (window.TapHoaDB) {
                window.TapHoaDB.hydrateImages(bodyEl);
            }
        },

        saveOrderFromModal: function () {
            if (!window.TapHoaDB) return;
            var items = Cart.getItems();
            if (items.length === 0) {
                window.alert("Chưa có sản phẩm nào trong giỏ để lưu hóa đơn.");
                return;
            }
            var nameEl = document.getElementById("checkoutCustomerName");
            var phoneEl = document.getElementById("checkoutCustomerPhone");
            var noteEl = document.getElementById("checkoutNote");
            var summary = Cart.getSummary();

            if (!window.confirm("Chốt hóa đơn gồm " + summary.totalQty + " sản phẩm, tổng tiền " + formatVND(summary.totalAmount) + "?\n(Tồn kho sẽ tự động trừ đi tương ứng.)")) {
                return;
            }

            try {
                var order = window.TapHoaDB.createOrder(items, {
                    fullname: nameEl ? nameEl.value : "",
                    phone: phoneEl ? phoneEl.value : "",
                    note: noteEl ? noteEl.value : "",
                    status: "Delivered"
                });
                Cart.clear();

                // Đóng modal chi tiết
                var modalEl = document.getElementById("cartSummaryModal");
                if (modalEl && window.bootstrap && window.bootstrap.Modal) {
                    var inst = window.bootstrap.Modal.getInstance(modalEl);
                    if (inst) inst.hide();
                }

                if (window.TapHoaLayout && window.TapHoaLayout.showToast) {
                    window.TapHoaLayout.showToast(
                        "Đã lưu hóa đơn #" + order.order_id + " (" + formatVND(order.total_amount) + ") và cập nhật tồn kho!",
                        "success"
                    );
                } else {
                    window.alert("Đã lưu hóa đơn #" + order.order_id + " thành công!");
                }

                window.dispatchEvent(new CustomEvent("taphoa:ordercreated", { detail: order }));
            } catch (err) {
                window.alert("Lỗi khi lưu hóa đơn: " + (err && err.message ? err.message : err));
            }
        },

        printReceipt: function (customOrder) {
            var items = [];
            var totalQty = 0;
            var totalAmount = 0;
            var titleSub = "Ngày lập: " + new Date().toLocaleString("vi-VN");

            if (customOrder && Array.isArray(customOrder.items)) {
                items = customOrder.items.map(function (it) {
                    return {
                        name: it.product_name || ("SP #" + it.product_id),
                        price: Number(it.price_at_time) || 0,
                        qty: Number(it.quantity) || 0
                    };
                });
                items.forEach(function (it) {
                    totalQty += it.qty;
                    totalAmount += it.price * it.qty;
                });
                titleSub = "Hóa đơn #" + customOrder.order_id + " • Khách: " + escapeHtml(customOrder.fullname || "Khách lẻ") +
                    " • " + escapeHtml(customOrder.orderdate || "");
            } else {
                items = Cart.getItems();
                if (items.length === 0) {
                    window.alert("Vui lòng chọn ít nhất 1 sản phẩm trước khi in phiếu tạm tính.");
                    return;
                }
                var summary = Cart.getSummary();
                totalQty = summary.totalQty;
                totalAmount = summary.totalAmount;
            }

            var rows = items.map(function (item, idx) {
                var sub = (Number(item.price) || 0) * (Number(item.qty) || 0);
                return "<tr>" +
                    "<td style='text-align:center;'>" + (idx + 1) + "</td>" +
                    "<td>" + escapeHtml(item.name) + "</td>" +
                    "<td style='text-align:right;'>" + formatVND(item.price) + "</td>" +
                    "<td style='text-align:center;'>" + item.qty + "</td>" +
                    "<td style='text-align:right;font-weight:600;'>" + formatVND(sub) + "</td>" +
                    "</tr>";
            }).join("");

            var win = window.open("", "_blank", "width=720,height=640");
            if (!win) {
                window.print();
                return;
            }
            win.document.write(
                "<!DOCTYPE html><html lang='vi'><head><meta charset='utf-8'><title>Phiếu tính tiền - Tạp Hoá 24H</title>" +
                "<style>body{font-family:'Segoe UI',Arial,sans-serif;padding:24px;color:#0f172a;}" +
                "h2{margin:0 0 4px;color:#059669;}p{margin:0 0 16px;color:#64748b;font-size:13px;}" +
                "table{width:100%;border-collapse:collapse;margin-top:12px;}" +
                "th,td{border:1px solid #cbd5e1;padding:8px 10px;font-size:14px;}" +
                "th{background:#ecfdf5;text-align:left;}" +
                ".total-row{background:#fef2f2;font-weight:700;color:#dc2626;font-size:16px;}" +
                "@media print{button{display:none;}}</style></head><body>" +
                "<h2>Tạp Hoá 24H &mdash; Phiếu " + (customOrder ? "hóa đơn" : "tạm tính") + "</h2>" +
                "<p>" + titleSub + "</p>" +
                "<table><thead><tr><th style='width:42px;text-align:center;'>STT</th><th>Sản phẩm</th>" +
                "<th style='text-align:right;'>Đơn giá</th><th style='text-align:center;width:60px;'>SL</th>" +
                "<th style='text-align:right;'>Thành tiền</th></tr></thead><tbody>" +
                rows +
                "<tr><td colspan='3' style='text-align:right;font-weight:600;'>Tổng số lượng:</td>" +
                "<td style='text-align:center;font-weight:600;'>" + totalQty + "</td><td></td></tr>" +
                "<tr class='total-row'><td colspan='4' style='text-align:right;'>TỔNG TIỀN THANH TOÁN:</td>" +
                "<td style='text-align:right;'>" + formatVND(totalAmount) + "</td></tr>" +
                "</tbody></table>" +
                "<div style='margin-top:20px;text-align:right;'>" +
                "<button onclick='window.print()' style='padding:8px 18px;font-size:14px;cursor:pointer;'>In phiếu</button></div>" +
                "</body></html>"
            );
            win.document.close();
        }
    };

    window.ClothesShopCart = Cart;
})();
