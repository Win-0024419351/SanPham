(function () {
    "use strict";

    var esc = window.ClothesShopCart.escapeHtml;
    var fmt = window.ClothesShopCart.formatVND;

    function statusBadge(status) {
        var s = String(status || "").toLowerCase();
        if (s === "delivered") return '<span class="order-status-badge bg-success-subtle text-success">Đã giao / Hoàn tất</span>';
        if (s === "shipped") return '<span class="order-status-badge bg-info-subtle text-info">Đang giao</span>';
        return '<span class="order-status-badge bg-warning-subtle text-warning-emphasis">Chờ xử lý</span>';
    }

    function render() {
        var stats = window.TapHoaDB.getStats();
        document.getElementById("lblProductsCount").textContent = stats.productsCount.toLocaleString("vi-VN");
        document.getElementById("lblCategoriesCount").textContent = stats.categoriesCount.toLocaleString("vi-VN");
        document.getElementById("lblOrdersCount").textContent = stats.ordersCount.toLocaleString("vi-VN");
        document.getElementById("lblCustomersCount").textContent = stats.customersCount.toLocaleString("vi-VN");

        // 6 sản phẩm mới nhất
        var recent = window.TapHoaDB.getProducts().slice(0, 6);
        var tbody = document.getElementById("recentProductsBody");
        if (tbody) {
            if (recent.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Chưa có sản phẩm nào.</td></tr>';
            } else {
                tbody.innerHTML = recent.map(function (p) {
                    var imgSrc = window.TapHoaDB.resolveImageUrl(p.image_url);
                    return (
                        '<tr>' +
                        '  <td class="ps-md-4" data-label="Ảnh">' +
                        '    <img src="' + esc(imgSrc) + '" data-img-ref="' + esc(p.image_url) + '" class="product-thumb" alt="' + esc(p.fullname) + '" onerror="this.onerror=null;this.src=\'./hinh_anh/no-image.svg\';" />' +
                        '  </td>' +
                        '  <td class="cell-stack-mobile fw-semibold" data-label="Tên sản phẩm">' + esc(p.fullname) + '</td>' +
                        '  <td data-label="Loại hàng"><span class="badge bg-primary-subtle text-primary fw-medium px-2 py-1">' + esc(p.category_name) + '</span></td>' +
                        '  <td class="fw-bold text-danger text-nowrap" data-label="Giá tiền">' + fmt(p.price) + '</td>' +
                        '  <td data-label="Số lượng">' + p.stock_quantity + '</td>' +
                        '  <td class="pe-md-4 text-end text-nowrap cell-actions" data-label="Thao tác">' +
                        '    <div class="d-inline-flex gap-1">' +
                        '      <button type="button" class="btn btn-sm btn-outline-danger" onclick="window.DashboardPage.deleteProduct(' + p.product_id + ')" title="Xóa sản phẩm">' +
                        '        <i class="bi bi-trash me-1"></i>Xóa' +
                        '      </button>' +
                        '    </div>' +
                        '  </td>' +
                        '</tr>'
                    );
                }).join("");
                window.TapHoaDB.hydrateImages(tbody);
            }
        }

        // 5 đơn hàng gần nhất
        var recentOrders = window.TapHoaDB.getOrders().slice(0, 5);
        var ordersBody = document.getElementById("recentOrdersBody");
        if (ordersBody) {
            if (recentOrders.length === 0) {
                ordersBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">Chưa có hóa đơn nào.</td></tr>';
            } else {
                ordersBody.innerHTML = recentOrders.map(function (o) {
                    return (
                        '<tr>' +
                        '  <td class="ps-md-4 fw-semibold text-muted" data-label="Mã đơn">#' + o.order_id + '</td>' +
                        '  <td data-label="Khách hàng">' +
                        '    <div class="fw-semibold">' + esc(o.fullname || "Khách lẻ") + '</div>' +
                        (o.phone_number ? '<small class="text-muted">' + esc(o.phone_number) + '</small>' : '') +
                        '  </td>' +
                        '  <td class="small text-muted" data-label="Ngày lập">' + esc(o.orderdate || "") + '</td>' +
                        '  <td class="fw-bold text-danger text-nowrap" data-label="Tổng tiền">' + fmt(o.total_amount) + '</td>' +
                        '  <td data-label="Trạng thái">' + statusBadge(o.status) + '</td>' +
                        '  <td class="pe-md-4 text-end text-nowrap cell-actions" data-label="Thao tác">' +
                        '    <div class="d-inline-flex gap-1">' +
                        '      <button type="button" class="btn btn-sm btn-outline-danger" onclick="window.DashboardPage.deleteOrder(' + o.order_id + ')" title="Xóa hóa đơn">' +
                        '        <i class="bi bi-trash me-1"></i>Xóa' +
                        '      </button>' +
                        '    </div>' +
                        '  </td>' +
                        '</tr>'
                    );
                }).join("");
            }
        }
    }

    function deleteProduct(productId) {
        var prod = window.TapHoaDB.getProductById(productId);
        if (!prod) return;
        if (!window.confirm('Bạn có chắc chắn muốn xóa sản phẩm "' + prod.fullname + '" không?')) {
            return;
        }
        try {
            window.TapHoaDB.deleteProduct(productId);
            window.ClothesShopCart.removeItem(productId);
            window.TapHoaLayout.showToast('Đã xóa sản phẩm <strong>' + esc(prod.fullname) + '</strong>.', "success");
        } catch (err) {
            window.TapHoaLayout.showToast("Không xóa được sản phẩm: " + esc(err && err.message ? err.message : err), "danger");
        }
    }

    function deleteOrder(orderId) {
        if (!window.confirm("Xóa hóa đơn #" + orderId + " khỏi lịch sử trên máy này?")) {
            return;
        }
        try {
            window.TapHoaDB.deleteOrder(orderId);
            window.TapHoaLayout.showToast("Đã xóa hóa đơn #" + orderId + ".", "success");
        } catch (err) {
            window.TapHoaLayout.showToast("Không xóa được hóa đơn: " + esc(err && err.message ? err.message : err), "danger");
        }
    }

    window.DashboardPage = {
        deleteProduct: deleteProduct,
        deleteOrder: deleteOrder
    };

    document.addEventListener("DOMContentLoaded", function () {
        window.TapHoaLayout.init("home", '<i class="bi bi-speedometer2 me-2 text-primary"></i>Tổng quan tiệm tạp hoá');
        window.TapHoaDB.init().then(render).catch(function (err) {
            window.TapHoaLayout.showToast("Không tải được dữ liệu: " + (err && err.message ? err.message : err), "danger");
        });
        window.addEventListener("taphoa:dbchange", render);
    });
})();
