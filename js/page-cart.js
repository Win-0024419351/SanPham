(function () {
    "use strict";

    var activeQuickFilter = "all";
    var esc = window.ClothesShopCart.escapeHtml;
    var fmt = window.ClothesShopCart.formatVND;

    function getStockBadgeCss(qty) {
        if (qty <= 0) return "badge bg-danger-subtle text-danger fw-semibold px-2 py-1";
        if (qty <= 12) return "badge bg-warning-subtle text-warning-emphasis fw-semibold px-2 py-1";
        return "badge bg-success-subtle text-success fw-semibold px-2 py-1";
    }

    function statusBadge(status) {
        var s = String(status || "").toLowerCase();
        if (s === "delivered") return '<span class="order-status-badge bg-success-subtle text-success">Đã hoàn tất</span>';
        if (s === "shipped") return '<span class="order-status-badge bg-info-subtle text-info">Đang giao</span>';
        return '<span class="order-status-badge bg-warning-subtle text-warning-emphasis">Chờ xử lý</span>';
    }

    function loadCategories() {
        var ddl = document.getElementById("ddlCategory");
        if (!ddl) return;
        var currentVal = ddl.value || "0";
        var cats = window.TapHoaDB.getCategories().slice().sort(function (a, b) {
            return a.fullname.localeCompare(b.fullname, "vi");
        });
        ddl.innerHTML = '<option value="0">Tất cả loại hàng</option>' +
            cats.map(function (c) {
                return '<option value="' + c.category_id + '">' + esc(c.fullname) + '</option>';
            }).join("");
        ddl.value = currentVal;
        if (!ddl.value) ddl.value = "0";
    }

    function renderGrid() {
        var kw = (document.getElementById("txtSearch").value || "").trim();
        var catId = Number(document.getElementById("ddlCategory").value) || 0;
        var list = window.TapHoaDB.getProducts({ keyword: kw, categoryId: catId });

        document.getElementById("lblProductCount").textContent = list.length + " sản phẩm";
        var grid = document.getElementById("shopGridSection");

        if (list.length === 0) {
            grid.innerHTML =
                '<div class="col-12">' +
                '  <div class="card-elevated text-center py-5 text-muted">' +
                '    <i class="bi bi-search fs-1 d-block mb-2 opacity-50"></i>' +
                '    <div class="fw-medium">Không tìm thấy sản phẩm nào phù hợp.</div>' +
                '  </div>' +
                '</div>';
            window.ClothesShopCart.syncView({ alwaysShowBar: true });
            return;
        }

        grid.innerHTML = list.map(function (p) {
            var imgSrc = window.TapHoaDB.resolveImageUrl(p.image_url);
            var outOfStock = p.stock_quantity <= 0;
            var disabledAttr = outOfStock ? ' disabled="disabled"' : '';
            var maxAttr = Math.max(1, p.stock_quantity);
            return (
                '<div class="col-6 col-md-4 col-xl-3 js-shop-col" data-stock="' + p.stock_quantity + '">' +
                '  <div class="shop-card"' +
                '       data-product-id="' + p.product_id + '"' +
                '       data-product-name="' + esc(p.fullname) + '"' +
                '       data-product-price="' + p.price + '"' +
                '       data-product-stock="' + p.stock_quantity + '"' +
                '       data-product-image="' + esc(p.image_url) + '"' +
                '       data-product-category="' + esc(p.category_name) + '">' +
                '    <div class="shop-card-img-wrap" onclick="window.CartPage.toggleCardSelection(this)">' +
                '      <img src="' + esc(imgSrc) + '" data-img-ref="' + esc(p.image_url) + '" alt="' + esc(p.fullname) + '" loading="lazy" onerror="this.onerror=null;this.src=\'./hinh_anh/no-image.svg\';" />' +
                '      <div class="shop-card-check" onclick="event.stopPropagation();">' +
                '        <input type="checkbox" class="select-product-checkbox js-select-product" aria-label="Chọn ' + esc(p.fullname) + '"' + disabledAttr + ' />' +
                '      </div>' +
                '      <span class="badge text-white shop-card-category text-truncate" style="background-color: rgba(15, 23, 42, 0.78);">' + esc(p.category_name) + '</span>' +
                '    </div>' +
                '    <div class="shop-card-body">' +
                '      <div class="shop-card-title" title="' + esc(p.fullname) + '">' + esc(p.fullname) + '</div>' +
                '      <div class="d-flex align-items-center justify-content-between gap-1 flex-wrap">' +
                '        <div class="shop-card-price">' + fmt(p.price) + '</div>' +
                '        <span class="' + getStockBadgeCss(p.stock_quantity) + '" style="font-size: 0.7rem;">' + (outOfStock ? "Hết hàng" : "Còn " + p.stock_quantity) + '</span>' +
                '      </div>' +
                '      <div class="mt-auto pt-2 d-flex flex-column gap-2">' +
                '        <div class="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center justify-content-between gap-1">' +
                '          <div class="' + (outOfStock ? "qty-stepper opacity-50" : "qty-stepper") + '">' +
                '            <button type="button" class="qty-btn js-qty-minus"' + disabledAttr + ' aria-label="Giảm">&minus;</button>' +
                '            <input type="number" class="qty-input js-qty-input" value="1" min="1" max="' + maxAttr + '"' + disabledAttr + ' aria-label="Số lượng" />' +
                '            <button type="button" class="qty-btn js-qty-plus"' + disabledAttr + ' aria-label="Tăng">+</button>' +
                '          </div>' +
                '          <small class="js-line-subtotal text-muted text-center text-sm-end text-truncate" style="font-size: 0.8rem;">' + fmt(p.price) + '</small>' +
                '        </div>' +
                '        <button type="button" class="btn btn-sm btn-outline-primary w-100 fw-semibold js-toggle-buy-btn" onclick="window.CartPage.toggleCardSelection(this)"' + disabledAttr + '>' +
                '          <i class="bi bi-cart-plus me-1"></i>Chọn mua' +
                '        </button>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +
                '</div>'
            );
        }).join("");

        window.TapHoaDB.hydrateImages(grid);
        window.ClothesShopCart.syncView({ alwaysShowBar: true });
        updateQuickFilterVisibility();
    }

    function toggleCardSelection(el) {
        var card = el.closest(".shop-card");
        if (!card) return;
        var chk = card.querySelector(".js-select-product");
        if (!chk || chk.disabled) return;
        chk.checked = !chk.checked;
        chk.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function applyQuickFilter(mode, btn) {
        activeQuickFilter = mode;
        document.querySelectorAll("[data-quick-filter]").forEach(function (b) {
            b.classList.remove("active");
        });
        if (btn) btn.classList.add("active");
        updateQuickFilterVisibility();
    }

    function updateQuickFilterVisibility() {
        document.querySelectorAll(".js-shop-col").forEach(function (col) {
            var stock = parseInt(col.getAttribute("data-stock"), 10) || 0;
            var card = col.querySelector(".shop-card");
            var pid = card ? card.getAttribute("data-product-id") : null;
            var isSelected = pid ? Boolean(window.ClothesShopCart.getItem(pid)) : false;

            var show = true;
            if (activeQuickFilter === "instock") show = stock > 0;
            else if (activeQuickFilter === "selected") show = isSelected;
            col.classList.toggle("d-none", !show);
        });
    }

    function clearCartOnCartPage() {
        var summary = window.ClothesShopCart.getSummary();
        if (summary.lineCount === 0) return;
        if (window.confirm("Bạn muốn bỏ chọn tất cả " + summary.lineCount + " loại sản phẩm?")) {
            window.ClothesShopCart.clear();
        }
    }

    function renderOrderHistory() {
        var body = document.getElementById("orderHistoryBody");
        if (!body) return;
        var orders = window.TapHoaDB.getOrders();
        var countBadge = document.getElementById("lblOrderHistoryCount");
        if (countBadge) countBadge.textContent = String(orders.length);

        if (orders.length === 0) {
            body.innerHTML = '<div class="text-center py-4 text-muted"><i class="bi bi-receipt fs-1 d-block mb-2 opacity-50"></i>Chưa có hóa đơn nào được lưu.</div>';
            return;
        }

        body.innerHTML = orders.map(function (o) {
            var linesHtml = o.items.map(function (it) {
                return '<div class="d-flex justify-content-between small text-muted">' +
                    '<span>' + esc(it.product_name) + ' &times; ' + it.quantity + '</span>' +
                    '<span>' + fmt(it.price_at_time * it.quantity) + '</span>' +
                    '</div>';
            }).join("");

            return (
                '<div class="border rounded-3 p-3 mb-2 bg-white">' +
                '  <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">' +
                '    <div>' +
                '      <strong class="text-dark">Hóa đơn #' + o.order_id + '</strong>' +
                '      <span class="ms-2">' + statusBadge(o.status) + '</span>' +
                '    </div>' +
                '    <strong class="text-danger fs-6">' + fmt(o.total_amount) + '</strong>' +
                '  </div>' +
                '  <div class="small text-muted mb-2">' +
                '    <i class="bi bi-person me-1"></i>' + esc(o.fullname || "Khách lẻ") +
                (o.phone_number ? ' &bull; ' + esc(o.phone_number) : '') +
                '    &bull; <i class="bi bi-clock me-1"></i>' + esc(o.orderdate || "") +
                '  </div>' +
                (o.note ? '<div class="small fst-italic text-secondary mb-2">Ghi chú: ' + esc(o.note) + '</div>' : '') +
                '  <div class="bg-light rounded-2 p-2 mb-2">' + linesHtml + '</div>' +
                '  <div class="d-flex flex-wrap justify-content-end gap-2">' +
                '    <button type="button" class="btn btn-sm btn-outline-secondary" onclick="window.CartPage.printOrder(' + o.order_id + ')">' +
                '      <i class="bi bi-printer me-1"></i>In lại' +
                '    </button>' +
                '    <button type="button" class="btn btn-sm btn-outline-danger" onclick="window.CartPage.deleteOrder(' + o.order_id + ')">' +
                '      <i class="bi bi-trash me-1"></i>Xóa' +
                '    </button>' +
                '  </div>' +
                '</div>'
            );
        }).join("");
    }

    function printOrder(orderId) {
        var order = window.TapHoaDB.getOrders().find(function (o) { return o.order_id === orderId; });
        if (order) window.ClothesShopCart.printReceipt(order);
    }

    function deleteOrder(orderId) {
        if (!window.confirm("Xóa hóa đơn #" + orderId + " khỏi lịch sử trên máy này?")) return;
        window.TapHoaDB.deleteOrder(orderId);
        renderOrderHistory();
        window.TapHoaLayout.showToast("Đã xóa hóa đơn #" + orderId + ".", "success");
    }

    window.CartPage = {
        toggleCardSelection: toggleCardSelection,
        applyQuickFilter: applyQuickFilter,
        clearCartOnCartPage: clearCartOnCartPage,
        printOrder: printOrder,
        deleteOrder: deleteOrder,
        renderOrderHistory: renderOrderHistory
    };

    document.addEventListener("DOMContentLoaded", function () {
        window.TapHoaLayout.init("cart", '<i class="bi bi-basket2-fill me-2 text-primary"></i>Chọn mua &amp; Tính tiền tạp hoá');

        window.TapHoaDB.init().then(function () {
            window.ClothesShopCart.reconcileWithDB();
            loadCategories();
            renderGrid();
            renderOrderHistory();

            window.ClothesShopCart.bindProductControls("#shopGridSection");
            window.addEventListener("clothesshop:cartchange", function () {
                window.ClothesShopCart.syncView({ alwaysShowBar: true });
                updateQuickFilterVisibility();
            });
            window.addEventListener("taphoa:ordercreated", function () {
                renderGrid();
                renderOrderHistory();
            });
        });

        document.getElementById("btnFilter").addEventListener("click", renderGrid);
        document.getElementById("ddlCategory").addEventListener("change", renderGrid);
        document.getElementById("txtSearch").addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.keyCode === 13) {
                e.preventDefault();
                renderGrid();
            }
        });
        document.getElementById("btnReset").addEventListener("click", function () {
            document.getElementById("txtSearch").value = "";
            document.getElementById("ddlCategory").value = "0";
            renderGrid();
        });
    });
})();
