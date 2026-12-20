(function () {
    "use strict";

    var deferredInstallPrompt = null;

    window.toggleSidebar = function () {
        var sidebar = document.getElementById("appSidebar");
        var backdrop = document.getElementById("sidebarBackdrop");
        if (sidebar && backdrop) {
            sidebar.classList.toggle("show");
            backdrop.classList.toggle("show");
        }
    };

    function showToast(message, type) {
        type = type || "success";
        var container = document.getElementById("pwaToastContainer");
        if (!container) {
            container = document.createElement("div");
            container.id = "pwaToastContainer";
            container.className = "pwa-toast-container";
            document.body.appendChild(container);
        }
        var cls = type === "danger" ? "alert-danger" : (type === "warning" ? "alert-warning" : "alert-success");
        var icon = type === "danger" ? "bi-exclamation-triangle-fill" : "bi-check-circle-fill";
        var el = document.createElement("div");
        el.className = "alert " + cls + " alert-dismissible fade show shadow-sm small fw-medium mb-2";
        el.innerHTML =
            '<i class="bi ' + icon + ' me-2"></i>' +
            '<span>' + message + '</span>' +
            '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Đóng"></button>';
        container.appendChild(el);
        setTimeout(function () {
            if (el.parentNode) {
                if (window.bootstrap && window.bootstrap.Alert) {
                    window.bootstrap.Alert.getOrCreateInstance(el).close();
                } else {
                    el.remove();
                }
            }
        }, 4200);
    }

    function updateOnlineStatus() {
        var el = document.getElementById("onlineStatusBadge");
        if (!el) return;
        if (navigator.onLine) {
            el.className = "offline-badge is-online d-none d-sm-inline-flex";
            el.innerHTML = '<i class="bi bi-wifi"></i><span>Online</span>';
        } else {
            el.className = "offline-badge is-offline d-inline-flex";
            el.innerHTML = '<i class="bi bi-wifi-off"></i><span>Offline</span>';
        }
    }

    function registerServiceWorker() {
        if ("serviceWorker" in navigator) {
            window.addEventListener("load", function () {
                navigator.serviceWorker.register("./sw.js").catch(function (err) {
                    console.warn("Không thể đăng ký Service Worker:", err);
                });
            });
        }
    }

    function handleInstallPrompt() {
        window.addEventListener("beforeinstallprompt", function (e) {
            e.preventDefault();
            deferredInstallPrompt = e;
            document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
                btn.classList.remove("d-none");
            });
        });

        window.addEventListener("appinstalled", function () {
            deferredInstallPrompt = null;
            document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
                btn.classList.add("d-none");
            });
            showToast("Đã cài đặt Tạp Hoá 24H lên thiết bị!", "success");
        });
    }

    function triggerInstall() {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        deferredInstallPrompt.userChoice.finally(function () {
            deferredInstallPrompt = null;
            document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
                btn.classList.add("d-none");
            });
        });
    }

    function renderBackupModal() {
        if (document.getElementById("backupDataModal")) return;
        var div = document.createElement("div");
        div.innerHTML =
            '<div class="modal fade" id="backupDataModal" tabindex="-1" aria-labelledby="backupDataModalLabel" aria-hidden="true">' +
            '  <div class="modal-dialog modal-dialog-centered">' +
            '    <div class="modal-content rounded-4 border-0 shadow">' +
            '      <div class="modal-header border-bottom">' +
            '        <h5 class="modal-title fw-bold" id="backupDataModalLabel">' +
            '          <i class="bi bi-database-gear text-primary me-2"></i>Quản lý dữ liệu trên máy' +
            '        </h5>' +
            '        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Đóng"></button>' +
            '      </div>' +
            '      <div class="modal-body">' +
            '        <p class="small text-muted mb-3">Toàn bộ sản phẩm, loại hàng, ảnh tự tải và hóa đơn đều lưu trực tiếp trên thiết bị này (<strong>localStorage &amp; IndexedDB</strong>), dùng được cả khi mất mạng.</p>' +
            '        <div class="d-grid gap-2">' +
            '          <button type="button" class="btn btn-primary fw-semibold" id="btnExportBackup">' +
            '            <i class="bi bi-download me-2"></i>Xuất file sao lưu (.json)' +
            '          </button>' +
            '          <label class="btn btn-outline-primary fw-semibold mb-0">' +
            '            <i class="bi bi-upload me-2"></i>Khôi phục từ file sao lưu (.json)' +
            '            <input type="file" id="inputImportBackup" accept=".json,application/json" class="d-none" />' +
            '          </label>' +
            '          <hr class="my-2" />' +
            '          <button type="button" class="btn btn-outline-danger btn-sm" id="btnResetSeedData">' +
            '            <i class="bi bi-arrow-counterclockwise me-2"></i>Khôi phục về dữ liệu mẫu ban đầu (28 SP)' +
            '          </button>' +
            '        </div>' +
            '      </div>' +
            '      <div class="modal-footer">' +
            '        <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Đóng</button>' +
            '      </div>' +
            '    </div>' +
            '  </div>' +
            '</div>';
        document.body.appendChild(div.firstChild);

        document.getElementById("btnExportBackup").addEventListener("click", function () {
            if (!window.TapHoaDB) return;
            window.TapHoaDB.exportBackup().then(function (payload) {
                var blob = new Blob([JSON.stringify(payload)], { type: "application/json;charset=utf-8" });
                var url = URL.createObjectURL(blob);
                var a = document.createElement("a");
                var date = new Date().toISOString().slice(0, 10);
                a.href = url;
                a.download = "taphoa24h-backup-" + date + ".json";
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
                showToast("Đã xuất file sao lưu dữ liệu thành công!", "success");
            });
        });

        document.getElementById("inputImportBackup").addEventListener("change", function (e) {
            var file = e.target.files && e.target.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function (ev) {
                try {
                    var obj = JSON.parse(ev.target.result);
                    window.TapHoaDB.importBackup(obj).then(function () {
                        if (window.ClothesShopCart) window.ClothesShopCart.reconcileWithDB();
                        showToast("Đã khôi phục dữ liệu thành công! Trang sẽ tải lại.", "success");
                        setTimeout(function () { window.location.reload(); }, 900);
                    }).catch(function (err) {
                        window.alert("Lỗi khôi phục: " + (err && err.message ? err.message : err));
                    });
                } catch (err2) {
                    window.alert("File JSON không hợp lệ.");
                }
            };
            reader.readAsText(file);
            e.target.value = "";
        });

        document.getElementById("btnResetSeedData").addEventListener("click", function () {
            if (!window.confirm("Khôi phục về 28 sản phẩm, 7 loại hàng và 5 đơn mẫu ban đầu?\nMọi thay đổi hiện tại trên máy này sẽ bị ghi đè.")) {
                return;
            }
            window.TapHoaDB.resetToSeed().then(function () {
                if (window.ClothesShopCart) window.ClothesShopCart.clear();
                showToast("Đã khôi phục dữ liệu mẫu ban đầu!", "success");
                setTimeout(function () { window.location.reload(); }, 700);
            }).catch(function (err) {
                window.alert("Không thể khôi phục dữ liệu mẫu: " + (err && err.message ? err.message : err));
            });
        });
    }

    function initLayout(activeKey, pageHeaderHtml) {
        var sidebarMount = document.getElementById("appSidebarMount");
        var topbarMount = document.getElementById("appTopbarMount");
        var footerMount = document.getElementById("appFooterMount");
        var bottomNavMount = document.getElementById("appBottomNavMount");

        var isActive = function (k) { return k === activeKey ? " active" : ""; };

        if (sidebarMount) {
            sidebarMount.innerHTML =
                '<div id="sidebarBackdrop" class="sidebar-backdrop" onclick="toggleSidebar()"></div>' +
                '<aside id="appSidebar" class="app-sidebar">' +
                '  <a href="./products.html" class="sidebar-brand">' +
                '    <span class="sidebar-brand-icon"><i class="bi bi-basket2-fill"></i></span>' +
                '    <div>' +
                '      <div class="fw-bold fs-5 lh-1">Tạp Hoá 24H</div>' +
                '      <small class="text-light opacity-75" style="font-size: 0.75rem;">Tiệm tạp hoá &amp; Tính tiền</small>' +
                '    </div>' +
                '  </a>' +
                '  <nav class="sidebar-nav">' +
                '    <div class="sidebar-section-title">Quản trị</div>' +
                '    <a href="./index.html" class="sidebar-link' + isActive("home") + '">' +
                '      <i class="bi bi-speedometer2"></i><span>Tổng quan</span>' +
                '    </a>' +
                '    <a href="./products.html" class="sidebar-link' + isActive("products") + '">' +
                '      <i class="bi bi-box-seam-fill"></i><span>Quản lý Sản phẩm</span>' +
                '    </a>' +
                '    <a href="./cart.html" class="sidebar-link justify-content-between' + isActive("cart") + '">' +
                '      <span class="d-flex align-items-center gap-2">' +
                '        <i class="bi bi-calculator-fill" style="margin-right: 0.25rem;"></i>' +
                '        <span>Chọn mua &amp; Tính tiền</span>' +
                '      </span>' +
                '      <span class="badge rounded-pill bg-warning text-dark d-none" data-cart-badge>0</span>' +
                '    </a>' +
                '    <a href="./categories.html" class="sidebar-link' + isActive("categories") + '">' +
                '      <i class="bi bi-tags-fill"></i><span>Loại sản phẩm</span>' +
                '    </a>' +
                '  </nav>' +
                '  <div class="sidebar-footer">' +
                '    <div class="d-flex align-items-center gap-2">' +
                '      <i class="bi bi-phone-fill text-success"></i>' +
                '      <span>Lưu nội bộ (Offline PWA)</span>' +
                '    </div>' +
                '    <button type="button" class="sidebar-data-btn" data-bs-toggle="modal" data-bs-target="#backupDataModal">' +
                '      <i class="bi bi-database-gear"></i><span>Sao lưu / Khôi phục</span>' +
                '    </button>' +
                '    <button type="button" class="sidebar-data-btn d-none" data-install-pwa onclick="window.TapHoaLayout.triggerInstall()">' +
                '      <i class="bi bi-download text-warning"></i><span>Cài app vào máy</span>' +
                '    </button>' +
                '  </div>' +
                '</aside>';
        }

        if (topbarMount) {
            topbarMount.innerHTML =
                '<header class="app-topbar">' +
                '  <div class="d-flex align-items-center gap-2 gap-sm-3 app-topbar-title">' +
                '    <button type="button" class="btn btn-outline-secondary btn-sm d-lg-none flex-shrink-0" onclick="toggleSidebar()" aria-label="Mở menu">' +
                '      <i class="bi bi-list fs-5"></i>' +
                '    </button>' +
                '    <div class="min-w-0 flex-grow-1">' +
                '      <h6 class="mb-0 fw-semibold text-dark">' + pageHeaderHtml + '</h6>' +
                '    </div>' +
                '  </div>' +
                '  <div class="d-flex align-items-center gap-2 gap-sm-3 flex-shrink-0">' +
                '    <span id="onlineStatusBadge" class="offline-badge is-online d-none d-sm-inline-flex"><i class="bi bi-wifi"></i><span>Online</span></span>' +
                '    <button type="button" class="btn btn-sm btn-success d-none install-banner-btn" data-install-pwa onclick="window.TapHoaLayout.triggerInstall()">' +
                '      <i class="bi bi-download"></i><span class="d-none d-md-inline">Cài app</span>' +
                '    </button>' +
                '    <a href="./cart.html" class="btn btn-sm btn-outline-primary position-relative d-inline-flex align-items-center gap-1" title="Chọn mua & Tính tiền">' +
                '      <i class="bi bi-cart3"></i>' +
                '      <span class="d-none d-sm-inline">Tính tiền</span>' +
                '      <span class="badge rounded-pill bg-danger ms-1 d-none" data-cart-badge>0</span>' +
                '    </a>' +
                '    <span class="badge rounded-pill bg-light text-dark border px-3 py-2 d-none d-md-inline-flex align-items-center gap-2">' +
                '      <i class="bi bi-clock text-primary"></i>' +
                '      <span id="liveClock"></span>' +
                '    </span>' +
                '    <div class="d-none d-sm-flex align-items-center gap-2">' +
                '      <div class="rounded-circle bg-success text-white d-flex align-items-center justify-content-center fw-semibold" style="width: 34px; height: 34px;">TH</div>' +
                '      <div class="d-none d-md-block lh-sm">' +
                '        <div class="fw-semibold small">Chủ tiệm</div>' +
                '        <div class="text-muted" style="font-size: 0.72rem;">Tạp Hoá 24H</div>' +
                '      </div>' +
                '    </div>' +
                '  </div>' +
                '</header>';
        }

        if (footerMount) {
            footerMount.innerHTML =
                '<footer class="app-footer d-flex flex-wrap justify-content-between align-items-center gap-2">' +
                '  <span>&copy; ' + new Date().getFullYear() + ' <strong>Tạp Hoá 24H</strong> &mdash; Quản lý hàng tạp hoá &amp; tính tiền bán hàng.</span>' +
                '  <span>Bootstrap 5 &bull; PWA Offline</span>' +
                '</footer>';
        }

        if (bottomNavMount) {
            bottomNavMount.innerHTML =
                '<nav class="mobile-bottom-nav d-lg-none" aria-label="Điều hướng di động">' +
                '  <a href="./index.html" class="mobile-nav-item' + isActive("home") + '">' +
                '    <i class="bi bi-speedometer2"></i><span>Tổng quan</span>' +
                '  </a>' +
                '  <a href="./products.html" class="mobile-nav-item' + isActive("products") + '">' +
                '    <i class="bi bi-box-seam"></i><span>Sản phẩm</span>' +
                '  </a>' +
                '  <a href="./cart.html" class="mobile-nav-item position-relative' + isActive("cart") + '">' +
                '    <i class="bi bi-calculator"></i><span>Tính tiền</span>' +
                '    <span class="mobile-nav-badge d-none" data-cart-badge>0</span>' +
                '  </a>' +
                '  <a href="./categories.html" class="mobile-nav-item' + isActive("categories") + '">' +
                '    <i class="bi bi-tags"></i><span>Loại hàng</span>' +
                '  </a>' +
                '</nav>';
        }

        // Đồng hồ thời gian thực
        var updateClock = function () {
            var el = document.getElementById("liveClock");
            if (!el) return;
            var now = new Date();
            el.textContent = now.toLocaleDateString("vi-VN") + " " + now.toLocaleTimeString("vi-VN");
        };
        updateClock();
        setInterval(updateClock, 1000);

        updateOnlineStatus();
        window.addEventListener("online", updateOnlineStatus);
        window.addEventListener("offline", updateOnlineStatus);

        renderBackupModal();
        handleInstallPrompt();
        registerServiceWorker();

        if (window.ClothesShopCart) {
            window.ClothesShopCart.updateBadges();
        }
    }

    window.TapHoaLayout = {
        init: initLayout,
        showToast: showToast,
        triggerInstall: triggerInstall
    };
})();
