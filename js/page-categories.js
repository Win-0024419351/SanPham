(function () {
    "use strict";

    var esc = window.ClothesShopCart.escapeHtml;
    var categoryModal = null;

    function render() {
        var cats = window.TapHoaDB.getCategories();
        var tbody = document.getElementById("categoriesTableBody");
        if (!tbody) return;

        if (cats.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-5 text-muted">Chưa có loại hàng nào.</td></tr>';
            return;
        }

        tbody.innerHTML = cats.map(function (c) {
            return (
                '<tr>' +
                '  <td class="ps-md-4 fw-semibold text-muted" data-label="Mã loại">#' + c.category_id + '</td>' +
                '  <td class="fw-semibold" data-label="Tên loại hàng">' + esc(c.fullname) + '</td>' +
                '  <td class="cell-stack-mobile text-muted small" data-label="Mô tả">' + esc(c.description) + '</td>' +
                '  <td data-label="Số sản phẩm">' +
                '    <span class="badge bg-primary-subtle text-primary px-2 py-1">' + c.product_count + ' sản phẩm</span>' +
                '  </td>' +
                '  <td class="pe-md-4 text-end text-nowrap cell-actions" data-label="Thao tác">' +
                '    <div class="d-inline-flex gap-1">' +
                '      <a href="./products.html?cat=' + c.category_id + '" class="btn btn-sm btn-outline-primary">' +
                '        <i class="bi bi-arrow-right-circle me-1"></i>Lọc SP' +
                '      </a>' +
                '      <button type="button" class="btn btn-sm btn-outline-secondary" onclick="window.CategoriesPage.openEdit(' + c.category_id + ')" title="Sửa">' +
                '        <i class="bi bi-pencil"></i>' +
                '      </button>' +
                '      <button type="button" class="btn btn-sm btn-outline-danger" onclick="window.CategoriesPage.remove(' + c.category_id + ')" title="Xóa">' +
                '        <i class="bi bi-trash"></i>' +
                '      </button>' +
                '    </div>' +
                '  </td>' +
                '</tr>'
            );
        }).join("");
    }

    function openAdd() {
        document.getElementById("catIdInput").value = "";
        document.getElementById("catNameInput").value = "";
        document.getElementById("catDescInput").value = "";
        document.getElementById("categoryModalLabel").textContent = "Thêm loại hàng mới";
        categoryModal.show();
    }

    function openEdit(id) {
        var cat = window.TapHoaDB.getCategories().find(function (c) { return c.category_id === id; });
        if (!cat) return;
        document.getElementById("catIdInput").value = String(cat.category_id);
        document.getElementById("catNameInput").value = cat.fullname;
        document.getElementById("catDescInput").value = cat.description;
        document.getElementById("categoryModalLabel").textContent = "Sửa loại hàng #" + cat.category_id;
        categoryModal.show();
    }

    function handleSave(e) {
        e.preventDefault();
        var idVal = document.getElementById("catIdInput").value;
        var name = (document.getElementById("catNameInput").value || "").trim();
        var desc = (document.getElementById("catDescInput").value || "").trim();

        if (!name) {
            window.alert("Tên loại hàng không được để trống.");
            return;
        }

        try {
            if (idVal) {
                window.TapHoaDB.updateCategory(Number(idVal), { fullname: name, description: desc });
                window.TapHoaLayout.showToast("Đã cập nhật loại hàng thành công!", "success");
            } else {
                window.TapHoaDB.addCategory({ fullname: name, description: desc });
                window.TapHoaLayout.showToast("Đã thêm loại hàng mới!", "success");
            }
            categoryModal.hide();
            render();
        } catch (err) {
            window.alert(err && err.message ? err.message : err);
        }
    }

    function remove(id) {
        var cat = window.TapHoaDB.getCategories().find(function (c) { return c.category_id === id; });
        if (!cat) return;
        if (!window.confirm('Bạn có chắc chắn muốn xóa loại hàng "' + cat.fullname + '" không?')) return;
        try {
            window.TapHoaDB.deleteCategory(id);
            render();
            window.TapHoaLayout.showToast('Đã xóa loại hàng "' + esc(cat.fullname) + '".', "success");
        } catch (err) {
            window.alert(err && err.message ? err.message : err);
        }
    }

    window.CategoriesPage = {
        openAdd: openAdd,
        openEdit: openEdit,
        remove: remove
    };

    document.addEventListener("DOMContentLoaded", function () {
        window.TapHoaLayout.init("categories", '<i class="bi bi-tags me-2 text-primary"></i>Danh mục Loại hàng tạp hoá');
        categoryModal = new window.bootstrap.Modal(document.getElementById("categoryModal"));
        document.getElementById("categoryForm").addEventListener("submit", handleSave);

        window.TapHoaDB.init().then(render);
        window.addEventListener("taphoa:dbchange", render);
    });
})();
