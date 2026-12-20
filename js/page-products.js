(function () {
    "use strict";

    var PAGE_SIZE = 10;
    var currentPage = 1;
    var editingProductId = null;
    var currentImageRef = "";

    var esc = window.ClothesShopCart.escapeHtml;
    var fmt = window.ClothesShopCart.formatVND;

    function getStockBadgeCss(qty) {
        if (qty <= 0) return "badge bg-danger-subtle text-danger fw-semibold px-2 py-1";
        if (qty <= 12) return "badge bg-warning-subtle text-warning-emphasis fw-semibold px-2 py-1";
        return "badge bg-success-subtle text-success fw-semibold px-2 py-1";
    }

    function showAlert(htmlMessage, isSuccess) {
        var panel = document.getElementById("pnlAlert");
        var lit = document.getElementById("litAlertMessage");
        if (!panel || !lit) return;
        panel.classList.remove("d-none", "alert-success", "alert-danger");
        panel.classList.add(isSuccess ? "alert-success" : "alert-danger");
        var icon = isSuccess
            ? '<i class="bi bi-check-circle-fill me-2"></i>'
            : '<i class="bi bi-exclamation-triangle-fill me-2"></i>';
        lit.innerHTML = icon + htmlMessage;
        if (isSuccess) {
            setTimeout(function () {
                panel.classList.add("d-none");
            }, 5000);
        }
    }

    function showValidationErrors(errors) {
        var box = document.getElementById("vsProductForm");
        if (!box) return;
        if (!errors || errors.length === 0) {
            box.classList.add("d-none");
            box.innerHTML = "";
            return;
        }
        box.classList.remove("d-none");
        box.innerHTML =
            '<div class="fw-semibold mb-1">Vui lòng kiểm tra lại dữ liệu nhập:</div>' +
            '<ul class="mb-0 ps-3">' +
            errors.map(function (msg) { return "<li>" + esc(msg) + "</li>"; }).join("") +
            '</ul>';
    }

    function loadCategoryDropdowns(keepSelectedCat, keepFilterCat) {
        var cats = window.TapHoaDB.getCategories().slice().sort(function (a, b) {
            return a.fullname.localeCompare(b.fullname, "vi");
        });

        var ddlCat = document.getElementById("ddlCategory");
        var ddlFilter = document.getElementById("ddlFilterCategory");

        if (ddlCat) {
            var val = keepSelectedCat !== undefined ? String(keepSelectedCat) : ddlCat.value;
            ddlCat.innerHTML = '<option value="0">-- Chọn loại hàng --</option>' +
                cats.map(function (c) {
                    return '<option value="' + c.category_id + '">' + esc(c.fullname) + '</option>';
                }).join("");
            ddlCat.value = val || "0";
            if (!ddlCat.value) ddlCat.value = "0";
        }

        if (ddlFilter) {
            var fval = keepFilterCat !== undefined ? String(keepFilterCat) : ddlFilter.value;
            ddlFilter.innerHTML = '<option value="0">Tất cả loại hàng</option>' +
                cats.map(function (c) {
                    return '<option value="' + c.category_id + '">' + esc(c.fullname) + '</option>';
                }).join("");
            ddlFilter.value = fval || "0";
            if (!ddlFilter.value) ddlFilter.value = "0";
        }
    }

    function renderStats() {
        var stats = window.TapHoaDB.getStats();
        document.getElementById("lblTotalProducts").textContent = stats.productsCount.toLocaleString("vi-VN");
        document.getElementById("lblTotalStock").textContent = stats.totalStock.toLocaleString("vi-VN");
        document.getElementById("lblTotalCategories").textContent = stats.categoriesCount.toLocaleString("vi-VN");
        document.getElementById("lblInventoryValue").textContent = fmt(stats.inventoryValue);
    }

    function scrollToListTop() {
        var section = document.getElementById("productListSection");
        if (!section) return;
        var topbar = document.querySelector(".app-topbar");
        var offset = (topbar ? topbar.offsetHeight : 0) + 12;
        var currentY = window.pageYOffset || document.documentElement.scrollTop || 0;
        var targetTop = Math.max(0, section.getBoundingClientRect().top + currentY - offset);
        window.scrollTo({ top: targetTop, left: 0, behavior: "smooth" });
    }

    function renderProductsGrid() {
        var kw = (document.getElementById("txtSearch").value || "").trim();
        var catId = Number(document.getElementById("ddlFilterCategory").value) || 0;
        var filtered = window.TapHoaDB.getProducts({ keyword: kw, categoryId: catId });

        var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        var startIdx = (currentPage - 1) * PAGE_SIZE;
        var pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

        document.getElementById("lblResultCount").textContent = filtered.length + " sản phẩm";

        var tbody = document.getElementById("productsTableBody");
        if (pageItems.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10" class="text-center py-5 text-muted fw-medium">Không tìm thấy sản phẩm nào phù hợp.</td></tr>';
        } else {
            tbody.innerHTML = pageItems.map(function (p) {
                var imgSrc = window.TapHoaDB.resolveImageUrl(p.image_url);
                var outOfStock = p.stock_quantity <= 0;
                var disabledAttr = outOfStock ? ' disabled="disabled"' : '';
                var maxAttr = Math.max(1, p.stock_quantity);
                return (
                    '<tr data-product-id="' + p.product_id + '"' +
                    '    data-product-name="' + esc(p.fullname) + '"' +
                    '    data-product-price="' + p.price + '"' +
                    '    data-product-stock="' + p.stock_quantity + '"' +
                    '    data-product-image="' + esc(p.image_url) + '"' +
                    '    data-product-category="' + esc(p.category_name) + '">' +
                    '  <td class="ps-md-3 text-center" data-label="Chọn">' +
                    '    <input type="checkbox" class="select-product-checkbox js-select-product" title="' + (outOfStock ? "Sản phẩm đã hết hàng" : "Chọn mua sản phẩm này") + '"' + disabledAttr + ' />' +
                    '  </td>' +
                    '  <td class="fw-semibold text-muted" data-label="Mã">#' + p.product_id + '</td>' +
                    '  <td data-label="Ảnh">' +
                    '    <img src="' + esc(imgSrc) + '" data-img-ref="' + esc(p.image_url) + '" alt="' + esc(p.fullname) + '" class="product-thumb" onerror="this.onerror=null;this.src=\'./hinh_anh/no-image.svg\';" />' +
                    '  </td>' +
                    '  <td class="cell-stack-mobile" data-label="Tên sản phẩm">' +
                    '    <div class="min-w-0 w-100">' +
                    '      <div class="fw-semibold text-dark">' + esc(p.fullname) + '</div>' +
                    '      <div class="text-muted small text-truncate product-desc-text" title="' + esc(p.description) + '">' + esc(p.description) + '</div>' +
                    '    </div>' +
                    '  </td>' +
                    '  <td data-label="Loại hàng">' +
                    '    <span class="badge bg-primary-subtle text-primary fw-medium px-2 py-1">' + esc(p.category_name) + '</span>' +
                    '  </td>' +
                    '  <td class="fw-bold text-danger text-nowrap" data-label="Đơn giá">' + fmt(p.price) + '</td>' +
                    '  <td data-label="SL mua">' +
                    '    <div class="' + (outOfStock ? "qty-stepper opacity-50" : "qty-stepper") + '">' +
                    '      <button type="button" class="qty-btn js-qty-minus"' + disabledAttr + ' aria-label="Giảm số lượng">&minus;</button>' +
                    '      <input type="number" class="qty-input js-qty-input" value="1" min="1" max="' + maxAttr + '"' + disabledAttr + ' aria-label="Số lượng mua" />' +
                    '      <button type="button" class="qty-btn js-qty-plus"' + disabledAttr + ' aria-label="Tăng số lượng">+</button>' +
                    '    </div>' +
                    '  </td>' +
                    '  <td class="text-nowrap" data-label="Thành tiền"><span class="js-line-subtotal text-muted">' + fmt(p.price) + '</span></td>' +
                    '  <td data-label="Tồn kho"><span class="' + getStockBadgeCss(p.stock_quantity) + '">' + p.stock_quantity + ' sp</span></td>' +
                    '  <td class="pe-md-3 text-end text-nowrap cell-actions" data-label="Thao tác">' +
                    '    <div class="d-inline-flex gap-1">' +
                    '      <button type="button" class="btn btn-sm btn-outline-primary" onclick="window.ProductsPage.startEdit(' + p.product_id + ')" title="Sửa sản phẩm">' +
                    '        <i class="bi bi-pencil-square me-1"></i>Sửa' +
                    '      </button>' +
                    '      <button type="button" class="btn btn-sm btn-outline-danger" onclick="window.ProductsPage.deleteProduct(' + p.product_id + ')" title="Xóa sản phẩm">' +
                    '        <i class="bi bi-trash me-1"></i>Xóa' +
                    '      </button>' +
                    '    </div>' +
                    '  </td>' +
                    '</tr>'
                );
            }).join("");
            window.TapHoaDB.hydrateImages(tbody);
        }

        renderPager(totalPages);
        window.ClothesShopCart.syncView();
    }

    function renderPager(totalPages) {
        var pager = document.getElementById("productsPager");
        if (!pager) return;
        if (totalPages <= 1) {
            pager.innerHTML = "";
            pager.classList.add("d-none");
            return;
        }
        pager.classList.remove("d-none");
        var html = '<button type="button" class="grid-pager-btn" ' + (currentPage === 1 ? "disabled" : "") + ' onclick="window.ProductsPage.goToPage(' + (currentPage - 1) + ')" aria-label="Trang trước">&laquo;</button>';
        for (var i = 1; i <= totalPages; i++) {
            html += '<button type="button" class="grid-pager-btn' + (i === currentPage ? " active" : "") + '" onclick="window.ProductsPage.goToPage(' + i + ')">' + i + '</button>';
        }
        html += '<button type="button" class="grid-pager-btn" ' + (currentPage === totalPages ? "disabled" : "") + ' onclick="window.ProductsPage.goToPage(' + (currentPage + 1) + ')" aria-label="Trang sau">&raquo;</button>';
        pager.innerHTML = html;
    }

    function resetForm() {
        editingProductId = null;
        currentImageRef = "";
        document.getElementById("txtFullName").value = "";
        document.getElementById("ddlCategory").value = "0";
        document.getElementById("txtPrice").value = "";
        document.getElementById("txtStockQuantity").value = "";
        document.getElementById("txtDescription").value = "";
        document.getElementById("fuImage").value = "";
        var previewReset = document.getElementById("imgPreview");
        previewReset.removeAttribute("data-img-ref");
        previewReset.src = "./hinh_anh/no-image.svg";

        document.getElementById("lblFormTitle").textContent = "Thêm sản phẩm mới";
        var badge = document.getElementById("lblFormModeBadge");
        badge.textContent = "Chế độ: Thêm mới";
        badge.className = "badge bg-primary-subtle text-primary px-3 py-2 rounded-pill";

        document.getElementById("btnSave").textContent = "Thêm sản phẩm";
        document.getElementById("btnCancelEdit").classList.add("d-none");
        document.getElementById("lblImageRequired").classList.remove("d-none");
        showValidationErrors([]);
    }

    function startEdit(productId) {
        var prod = window.TapHoaDB.getProductById(productId);
        if (!prod) return;

        editingProductId = prod.product_id;
        currentImageRef = prod.image_url || "no-image.svg";

        document.getElementById("txtFullName").value = prod.fullname;
        document.getElementById("ddlCategory").value = String(prod.category_id);
        document.getElementById("txtPrice").value = String(prod.price);
        document.getElementById("txtStockQuantity").value = String(prod.stock_quantity);
        document.getElementById("txtDescription").value = prod.description || "";
        document.getElementById("fuImage").value = "";

        var previewImg = document.getElementById("imgPreview");
        previewImg.setAttribute("data-img-ref", currentImageRef);
        previewImg.src = window.TapHoaDB.resolveImageUrl(currentImageRef);
        window.TapHoaDB.hydrateImages(document.getElementById("productFormCard"));

        document.getElementById("lblFormTitle").textContent = "Cập nhật sản phẩm #" + prod.product_id;
        var badge = document.getElementById("lblFormModeBadge");
        badge.textContent = "Chế độ: Chỉnh sửa #" + prod.product_id;
        badge.className = "badge bg-warning-subtle text-warning-emphasis px-3 py-2 rounded-pill";

        document.getElementById("btnSave").textContent = "Lưu cập nhật";
        document.getElementById("btnCancelEdit").classList.remove("d-none");
        document.getElementById("lblImageRequired").classList.add("d-none");
        showValidationErrors([]);

        document.getElementById("productFormCard").scrollIntoView({ behavior: "smooth", block: "start" });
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
            if (editingProductId === productId) resetForm();
            renderStats();
            renderProductsGrid();
            showAlert('Đã xóa sản phẩm <strong>' + esc(prod.fullname) + '</strong>.', true);
        } catch (err) {
            showAlert("Lỗi khi xóa sản phẩm: " + esc(err && err.message ? err.message : err), false);
        }
    }

    function handleSaveProduct(e) {
        if (e) e.preventDefault();
        var name = (document.getElementById("txtFullName").value || "").trim();
        var catId = Number(document.getElementById("ddlCategory").value) || 0;
        var priceRaw = (document.getElementById("txtPrice").value || "").trim().replace(/,/g, "");
        var stockRaw = (document.getElementById("txtStockQuantity").value || "").trim();
        var desc = (document.getElementById("txtDescription").value || "").trim();
        var fileInput = document.getElementById("fuImage");
        var file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;

        var errors = [];
        if (!name) errors.push("Tên sản phẩm không được để trống.");
        if (catId <= 0) errors.push("Vui lòng chọn loại hàng.");

        var price = Number(priceRaw);
        if (!priceRaw) errors.push("Giá tiền không được để trống.");
        else if (isNaN(price)) errors.push("Giá tiền phải là một số hợp lệ.");
        else if (price < 1 || price > 999999999) errors.push("Giá tiền phải lớn hơn 0 và nhỏ hơn 1 tỷ đồng.");

        var stock = Number(stockRaw);
        if (stockRaw === "") errors.push("Số lượng không được để trống.");
        else if (!/^-?\d+$/.test(stockRaw)) errors.push("Số lượng phải là số nguyên hợp lệ.");
        else if (stock < 0 || stock > 1000000) errors.push("Số lượng phải từ 0 đến 1,000,000.");

        if (!editingProductId && !file) {
            errors.push("Vui lòng chọn ảnh sản phẩm khi thêm mới.");
        }
        if (file) {
            if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(file.name)) {
                errors.push("Chỉ chấp nhận tệp ảnh (.jpg, .jpeg, .png, .gif, .webp).");
            }
            if (file.size > 5 * 1024 * 1024) {
                errors.push("Dung lượng ảnh tối đa là 5MB.");
            }
        }

        if (errors.length > 0) {
            showValidationErrors(errors);
            return;
        }
        showValidationErrors([]);

        var saveBtn = document.getElementById("btnSave");
        saveBtn.disabled = true;

        var imgTask = file
            ? window.TapHoaDB.saveUploadedImage(file)
            : Promise.resolve(currentImageRef || "no-image.svg");

        imgTask.then(function (savedImgRef) {
            var payload = {
                fullname: name,
                category_id: catId,
                price: price,
                stock_quantity: Math.floor(stock),
                description: desc,
                image_url: savedImgRef
            };

            if (editingProductId) {
                window.TapHoaDB.updateProduct(editingProductId, payload);
                window.ClothesShopCart.reconcileWithDB();
                showAlert('Đã cập nhật sản phẩm <strong>' + esc(name) + '</strong> thành công!', true);
            } else {
                window.TapHoaDB.addProduct(payload);
                currentPage = 1;
                showAlert('Đã thêm sản phẩm <strong>' + esc(name) + '</strong> thành công!', true);
            }

            resetForm();
            renderStats();
            renderProductsGrid();
        }).catch(function (err) {
            showAlert("Lỗi khi lưu sản phẩm: " + esc(err && err.message ? err.message : err), false);
        }).finally(function () {
            saveBtn.disabled = false;
        });
    }

    function toggleSelectAllOnPage(masterChk) {
        var checks = document.querySelectorAll("#productListSection .js-select-product:not(:disabled)");
        checks.forEach(function (chk) {
            if (chk.checked !== masterChk.checked) {
                chk.checked = masterChk.checked;
                chk.dispatchEvent(new Event("change", { bubbles: true }));
            }
        });
    }

    function clearSelectedCartConfirm() {
        var summary = window.ClothesShopCart.getSummary();
        if (summary.lineCount === 0) return;
        if (window.confirm("Bạn muốn bỏ chọn tất cả " + summary.lineCount + " loại sản phẩm đã chọn mua?")) {
            window.ClothesShopCart.clear();
        }
    }

    window.ProductsPage = {
        startEdit: startEdit,
        deleteProduct: deleteProduct,
        goToPage: function (page) {
            currentPage = page;
            renderProductsGrid();
            scrollToListTop();
        },
        toggleSelectAllOnPage: toggleSelectAllOnPage,
        clearSelectedCartConfirm: clearSelectedCartConfirm
    };

    document.addEventListener("DOMContentLoaded", function () {
        window.TapHoaLayout.init("products", '<i class="bi bi-basket2 me-2 text-primary"></i>Quản lý Hàng tạp hoá');

        var params = new URLSearchParams(window.location.search);
        var catParam = params.get("cat") || "0";

        window.TapHoaDB.init().then(function () {
            loadCategoryDropdowns("0", catParam);
            renderStats();
            renderProductsGrid();

            window.ClothesShopCart.bindProductControls("#productListSection");
            window.addEventListener("clothesshop:cartchange", function () {
                window.ClothesShopCart.syncView();
            });
            window.addEventListener("taphoa:ordercreated", function () {
                renderStats();
                renderProductsGrid();
            });
            window.ClothesShopCart.syncView();

            if (catParam !== "0") {
                setTimeout(scrollToListTop, 120);
            }
        });

        // Xem trước ảnh khi chọn file
        var fu = document.getElementById("fuImage");
        if (fu) {
            fu.addEventListener("change", function () {
                var img = document.getElementById("imgPreview");
                if (!fu.files || !fu.files[0]) return;
                var file = fu.files[0];
                if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(file.name)) return;
                var reader = new FileReader();
                reader.onload = function (ev) {
                    img.src = ev.target.result;
                };
                reader.readAsDataURL(file);
            });
        }

        document.getElementById("productForm").addEventListener("submit", handleSaveProduct);
        document.getElementById("btnCancelEdit").addEventListener("click", resetForm);

        var runSearch = function () {
            currentPage = 1;
            renderProductsGrid();
        };

        document.getElementById("btnSearch").addEventListener("click", runSearch);
        document.getElementById("ddlFilterCategory").addEventListener("change", runSearch);
        document.getElementById("txtSearch").addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.keyCode === 13) {
                e.preventDefault();
                runSearch();
            }
        });
        document.getElementById("btnResetFilter").addEventListener("click", function () {
            document.getElementById("txtSearch").value = "";
            document.getElementById("ddlFilterCategory").value = "0";
            runSearch();
        });
    });
})();
