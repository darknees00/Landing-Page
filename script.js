// Year
// document.getElementById("y").textContent = new Date().getFullYear();

// Drawer
const openDrawer = document.getElementById("openDrawer");
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("drawerBackdrop");

function showDrawer() {
  backdrop.style.display = "block";
  drawer.classList.add("open");
}
function hideDrawer() {
  backdrop.style.display = "none";
  drawer.classList.remove("open");
}

openDrawer?.addEventListener("click", showDrawer);
backdrop?.addEventListener("click", hideDrawer);
document
  .querySelectorAll("[data-close-drawer]")
  .forEach((a) => a.addEventListener("click", hideDrawer));

// Slider
const slides = Array.from(document.querySelectorAll(".slide"));
const thumbs = Array.from(document.querySelectorAll(".thumb"));
const prevBtn = document.getElementById("prevBtn");
const nextBtn = document.getElementById("nextBtn");

let idx = 0;

function setSlide(i) {
  if (!slides.length) return;
  idx = (i + slides.length) % slides.length;
  slides.forEach((s, k) => s.classList.toggle("active", k === idx));
  thumbs.forEach((t, k) => t.classList.toggle("active", k === idx));
}

prevBtn?.addEventListener("click", () => setSlide(idx - 1));
nextBtn?.addEventListener("click", () => setSlide(idx + 1));
thumbs.forEach((t) =>
  t.addEventListener("click", () => setSlide(Number(t.dataset.i))),
);

// Swipe
const slider = document.getElementById("slider");
let startX = 0;

slider?.addEventListener(
  "touchstart",
  (e) => {
    startX = e.touches[0].clientX;
  },
  { passive: true },
);

slider?.addEventListener("touchend", (e) => {
  const endX = e.changedTouches[0].clientX;
  const dx = endX - startX;
  if (Math.abs(dx) > 40) setSlide(dx > 0 ? idx - 1 : idx + 1);
});

// Active nav highlight theo scroll
const navLinks = Array.from(document.querySelectorAll(".nav a"));
const sections = navLinks.map((a) =>
  document.querySelector(a.getAttribute("href")),
);

window.addEventListener("scroll", () => {
  const y = window.scrollY + 90;
  let active = 0;
  sections.forEach((sec, i) => {
    if (sec && sec.offsetTop <= y) active = i;
  });
  navLinks.forEach((a, i) => a.classList.toggle("active", i === active));
});

function formatVND(n) {
  const num = Number(n || 0);
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("vi-VN") + "đ";
}
function formatOld(n) {
  const num = Number(n || 0);
  if (!Number.isFinite(num)) return "";
  return num.toLocaleString("vi-VN") + " VNĐ";
}
function setupPriceSync({ formId, priceId, oldId }) {
  const form = document.getElementById(formId);
  const salePriceEl = document.getElementById(priceId);
  const saleOldEl = document.getElementById(oldId);
  if (!form) return;

  function sync() {
    const opt = form.querySelector('input[name="light"]:checked');
    if (!opt) return;
    const price = opt.dataset.price;
    const old = opt.dataset.old;
    if (salePriceEl && price) salePriceEl.textContent = formatVND(price);
    if (saleOldEl && old) saleOldEl.textContent = formatOld(old);
  }

  form
    .querySelectorAll('input[name="light"]')
    .forEach((r) => r.addEventListener("change", sync));
  sync();
}

setupPriceSync({ formId: "orderForm", priceId: "salePrice", oldId: "saleOld" });
setupPriceSync({
  formId: "orderFormModal",
  priceId: "salePriceModal",
  oldId: "saleOldModal",
});

// ===== SEND ORDER TO GOOGLE SHEET (Apps Script Web App) =====
// 1) Tạo Google Sheet → Extensions (Tiện ích mở rộng) → Apps Script
// 2) Dán code doPost (mình gửi ở phần hướng dẫn) → Deploy Web app
// 3) Lấy URL Web app và dán vào biến dưới đây
const SHEET_WEBAPP_URL =
  "https://script.google.com/macros/s/AKfycbwABw26IjZGiC1WnQsTg_y5ZA0Ge2rXwl6GSX22Wt_26VxLkpZMrwxJ1EPT8GSplvqoow/exec";

function buildOrderPayload(formId, form) {
  const data = Object.fromEntries(new FormData(form).entries());
  const opt = form.querySelector('input[name="light"]:checked');
  const price = opt?.dataset?.price || "";
  const old = opt?.dataset?.old || "";

  return {
    ts: new Date().toISOString(),
    formId,
    pageUrl: location.href,
    referrer: document.referrer || "",
    userAgent: navigator.userAgent,
    name: data.name || "",
    phone: data.phone || "",
    address: data.address || "",
    light: data.light || "",
    price,
    old,
  };
}

async function postToSheet(payload) {
  if (!SHEET_WEBAPP_URL || SHEET_WEBAPP_URL.includes("PASTE_YOUR")) {
    throw new Error(
      "Bạn chưa dán URL Web App của Google Apps Script vào biến SHEET_WEBAPP_URL",
    );
  }

  // Apps Script Web App thường không trả CORS headers,
  // nên dùng mode: 'no-cors' để gửi được từ landing page.
  // Khi 'no-cors', bạn không đọc được response nhưng request vẫn được ghi vào Sheet.
  await fetch(SHEET_WEBAPP_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function attachSubmit(formId) {
  const form = document.getElementById(formId);
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const btn = form.querySelector('button[type="submit"]');
    const oldText = btn?.textContent;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "ĐANG GỬI...";
    }

    try {
      const payload = buildOrderPayload(formId, form);
      await postToSheet(payload);

      alert("Đặt hàng thành công! Shop sẽ liên hệ sớm.");
      form.reset();

      // Nếu là form trong popup thì đóng popup luôn
      if (formId === "orderFormModal") closeModal();
    } catch (err) {
      console.error(err);
      alert(
        "Gửi đơn hàng thất bại. Vui lòng thử lại hoặc liên hệ hotline.\n" +
          (err?.message || ""),
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = oldText || "ĐẶT HÀNG";
      }
    }
  });
}

attachSubmit("orderForm");
attachSubmit("orderFormModal");

// ===== MODAL ORDER =====
const orderModal = document.getElementById("orderModal");
const openOrderBtns = Array.from(
  document.querySelectorAll("[data-open-order]"),
);
const closeModalBtns = Array.from(
  document.querySelectorAll("[data-close-modal]"),
);

function openModal() {
  if (!orderModal) return;
  orderModal.classList.add("show");
  orderModal.setAttribute("aria-hidden", "false");
  document.documentElement.style.overflow = "hidden";
}
function closeModal() {
  if (!orderModal) return;
  orderModal.classList.remove("show");
  orderModal.setAttribute("aria-hidden", "true");
  document.documentElement.style.overflow = "";
}

openOrderBtns.forEach((btn) => btn.addEventListener("click", openModal));
closeModalBtns.forEach((btn) => btn.addEventListener("click", closeModal));

// Chuyển mọi nút/CTA trỏ #order sang mở popup
document.querySelectorAll('a[href="#order"]').forEach((a) =>
  a.addEventListener("click", (e) => {
    e.preventDefault();
    openModal();
  }),
);

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});
