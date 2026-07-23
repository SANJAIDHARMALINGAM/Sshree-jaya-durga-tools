/* =====================================================
   DOCMAKER ADMIN PANEL
===================================================== */

const API_URL = "http://localhost:5000";
let adminToken = sessionStorage.getItem("adminToken");
let currentSectionId = "dashboard";
let statsChart;
let editingCategoryId = null;
let editingProductId = null;
let categoriesCache = [];
let productsCache = [];
let categoryReturnSection = null;
let bannerSettingsCache = null;
let bannerPreviewObjectUrl = null;
let productPreviewObjectUrl = null;
const categoryDefinitions = [
  {
    name: "Electronics",
    aliases: ["electronics", "mobiles, computers", "tv, appliances, electronics"]
  },
  {
    name: "Fashion",
    aliases: ["fashion", "men's fashion", "women's fashion", "cloths", "clothes"]
  },
  {
    name: "Accessories",
    aliases: ["accessories", "accessory"]
  },
  {
    name: "Home",
    aliases: ["home", "home, kitchen, pets"]
  },
  {
    name: "Beauty & Personal Care",
    aliases: ["beauty", "beauty & personal care", "beauty, health, grocery"]
  },
  {
    name: "Sports",
    aliases: ["sports", "sports, fitness, bags, luggage"]
  },
  {
    name: "Toys",
    aliases: ["toys", "toys, baby products, kids' fashion"]
  },
  {
    name: "Automotive",
    aliases: ["automotive", "car, motorbike, industrial"]
  },
  {
    name: "Books",
    aliases: ["books", "pen", "stationery"]
  }
];
const categoryAliasMap = new Map();

categoryDefinitions.forEach(definition => {
  categoryAliasMap.set(definition.name.toLowerCase(), definition.name);
  definition.aliases.forEach(alias => {
    categoryAliasMap.set(alias.toLowerCase(), definition.name);
  });
});

function getAssetUrl(imagePath) {
  if (!imagePath) return "";
  if (imagePath.startsWith("http") || imagePath.startsWith("data:")) return imagePath;
  return `${API_URL}/${imagePath.replace(/^\/+/, "")}`;
}

function formatPrice(price) {
  const rawValue = String(price ?? "").replace(/,/g, "").trim();
  const numericValue = Number(rawValue);

  if (!Number.isNaN(numericValue) && rawValue !== "") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0
    }).format(numericValue);
  }

  return `&#8377;${price}`;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function normalizeCategoryName(value) {
  const normalizedValue = String(value ?? "").trim();
  if (!normalizedValue) return "";

  return categoryAliasMap.get(normalizedValue.toLowerCase()) || normalizedValue;
}

function normalizeRatingValue(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.max(0, Math.min(5, Math.round(numericValue)));
}

function getRatingLabel(value) {
  const normalizedValue = normalizeRatingValue(value);
  if (!normalizedValue) {
    return "No rating yet";
  }

  return `${normalizedValue} Star${normalizedValue === 1 ? "" : "s"}`;
}

function renderRatingStars(value) {
  const normalizedValue = normalizeRatingValue(value);
  const stars = Array.from({ length: 5 }, (_, index) =>
    `<span class="rating-star${index < normalizedValue ? " filled" : ""}">&#9733;</span>`
  ).join("");

  return `
    <div class="rating-display" aria-label="${normalizedValue ? `${normalizedValue} out of 5 stars` : "No rating"}">
      <span class="rating-stars">${stars}</span>
      <span class="rating-text">${normalizedValue ? `${normalizedValue}/5` : "No rating"}</span>
    </div>
  `;
}

function normalizeCategoryCollection(categories) {
  const categoriesByName = new Map();

  categories.forEach(category => {
    const normalizedName = normalizeCategoryName(category.name);
    if (!normalizedName) return;

    if (!categoriesByName.has(normalizedName)) {
      categoriesByName.set(normalizedName, {
        ...category,
        name: normalizedName
      });
      return;
    }

    const existingCategory = categoriesByName.get(normalizedName);
    if (!existingCategory.image && category.image) {
      existingCategory.image = category.image;
    }
  });

  const orderedCategories = [];
  categoryDefinitions.forEach(definition => {
    if (categoriesByName.has(definition.name)) {
      orderedCategories.push(categoriesByName.get(definition.name));
      categoriesByName.delete(definition.name);
      return;
    }

    orderedCategories.push({
      _id: `default-${definition.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: definition.name,
      image: ""
    });
  });

  return [...orderedCategories, ...categoriesByName.values()];
}

function populateProductCategoryOptions(selectedValue = "") {
  const productCategory = document.getElementById("productCategory");
  const productCategoryMenu = document.getElementById("productCategoryMenu");
  const productCategoryTrigger = document.getElementById("productCategoryTrigger");
  const productCategoryTriggerLabel = document.getElementById("productCategoryTriggerLabel");
  if (!productCategory) return;

  const normalizedSelectedValue = normalizeCategoryName(selectedValue || productCategory.value);
  productCategory.innerHTML = `<option value="">Select Category</option>`;
  if (productCategoryMenu) {
    productCategoryMenu.innerHTML = "";
  }

  categoriesCache.forEach(category => {
    const option = document.createElement("option");
    option.value = category.name;
    option.textContent = category.name;
    productCategory.appendChild(option);

    if (productCategoryMenu) {
      const optionButton = document.createElement("button");
      optionButton.type = "button";
      optionButton.className = "custom-select-option";
      optionButton.textContent = category.name;
      optionButton.dataset.value = category.name;
      optionButton.onclick = () => setProductCategoryValue(category.name);
      productCategoryMenu.appendChild(optionButton);
    }
  });

  const hasMatchingOption = categoriesCache.some(category => category.name === normalizedSelectedValue);
  productCategory.value = hasMatchingOption ? normalizedSelectedValue : "";
  productCategory.disabled = categoriesCache.length === 0;

  if (productCategoryTrigger) {
    productCategoryTrigger.disabled = categoriesCache.length === 0;
  }

  if (productCategoryTriggerLabel) {
    productCategoryTriggerLabel.textContent = productCategory.value || "Select Category";
  }

  updateProductCategorySelectionState();
}

function updateProductCategorySelectionState() {
  const productCategory = document.getElementById("productCategory");
  const productCategoryMenu = document.getElementById("productCategoryMenu");
  if (!productCategory || !productCategoryMenu) return;

  productCategoryMenu.querySelectorAll(".custom-select-option").forEach(option => {
    option.classList.toggle("active", option.dataset.value === productCategory.value);
  });
}

function closeProductCategoryDropdown() {
  const productCategorySelect = document.getElementById("productCategorySelect");
  const productCategoryMenu = document.getElementById("productCategoryMenu");
  if (!productCategorySelect || !productCategoryMenu) return;

  productCategorySelect.classList.remove("open");
  productCategoryMenu.classList.add("hidden");
}

function toggleProductCategoryDropdown(event) {
  event.stopPropagation();

  const productCategoryTrigger = document.getElementById("productCategoryTrigger");
  const productCategorySelect = document.getElementById("productCategorySelect");
  const productCategoryMenu = document.getElementById("productCategoryMenu");

  if (!productCategoryTrigger || !productCategorySelect || !productCategoryMenu || productCategoryTrigger.disabled) {
    return;
  }

  const isOpen = productCategorySelect.classList.contains("open");
  closeProductCategoryDropdown();

  if (!isOpen) {
    productCategorySelect.classList.add("open");
    productCategoryMenu.classList.remove("hidden");
  }
}

function setProductCategoryValue(value) {
  const productCategory = document.getElementById("productCategory");
  const productCategoryTriggerLabel = document.getElementById("productCategoryTriggerLabel");
  if (!productCategory) return;

  productCategory.value = value;

  if (productCategoryTriggerLabel) {
    productCategoryTriggerLabel.textContent = value || "Select Category";
  }

  updateProductCategorySelectionState();
  closeProductCategoryDropdown();
}

function renderProductItem(product) {
  const normalizedCategory = normalizeCategoryName(product.category);
  const productRating = normalizeRatingValue(product.rating);
  const productSize = String(product.size || "").trim();
  const imageMarkup = product.image
    ? `<img src="${getAssetUrl(product.image)}" alt="${escapeHtml(product.name)}">`
    : `<div class="product-thumb-fallback">No Image</div>`;

  const categoryMarkup = normalizedCategory
    ? `<span class="product-badge">${escapeHtml(normalizedCategory)}</span>`
    : "";

  const featuredMarkup = product.featured
    ? `<span class="product-badge product-badge-featured">Featured</span>`
    : "";

  const linkMarkup = product.link
    ? `<a class="product-link" href="${product.link}" target="_blank" rel="noopener noreferrer">Open product link</a>`
    : `<span class="product-link product-link-muted">No link added</span>`;

  const sizeMarkup = productSize
    ? `<span class="product-link product-link-muted">Size: ${escapeHtml(productSize)}</span>`
    : "";

  return `
    <article class="product-item">
      <div class="product-thumb">
        ${imageMarkup}
      </div>
      <div class="product-details">
        <div class="product-topline">
          <h3>${escapeHtml(product.name)}</h3>
        </div>
        <div class="product-meta">
          ${categoryMarkup}
          ${featuredMarkup}
        </div>
        ${renderRatingStars(productRating)}
        ${sizeMarkup}
        ${linkMarkup}
      </div>
      <div class="product-actions">
        <span class="product-price">${formatPrice(product.price)}</span>
        <button class="secondary-btn" onclick="startEditProduct('${product._id}')">Edit</button>
        <button class="delete-btn" onclick="deleteProduct('${product._id}')">Delete</button>
      </div>
    </article>
  `;
}

function renderCategoryItem(category) {
  const imageMarkup = category.image
    ? `<img src="${getAssetUrl(category.image)}" alt="${escapeHtml(category.name)}">`
    : `<div class="product-thumb-fallback">Category</div>`;

  const imageStatus = category.image
    ? `<span class="product-badge">Image Added</span>`
    : `<span class="product-badge">No Image</span>`;

  return `
    <article class="product-item">
      <div class="product-thumb">
        ${imageMarkup}
      </div>
      <div class="product-details">
        <div class="product-topline">
          <h3>${escapeHtml(category.name)}</h3>
        </div>
        <div class="product-meta">
          <span class="product-badge product-badge-featured">Storefront Category</span>
          ${imageStatus}
        </div>
        <span class="product-link product-link-muted">Used in storefront navigation and category sections.</span>
      </div>
      <div class="product-actions category-actions">
        <button class="secondary-btn" onclick="startEditCategory('${category._id}')">Edit</button>
        <button class="delete-btn" onclick="deleteCategory('${category._id}')">Delete</button>
      </div>
    </article>
  `;
}

/* =====================================================
   PROTECT ADMIN PAGE
===================================================== */
if (!adminToken) {
  window.location.href = "login.html";
}

/* =====================================================
   STARTUP
===================================================== */
function initializeAdminPanel() {
  resetBannerForm();
  loadBannerSettings();
  loadStats();
  loadProducts();
  loadCategories();
  loadChart();
  initDragDrop();
  initAdminCopyProtection();
  setProductRating(0, true);
  setEditProductRating(0, true);
  setActiveNav(currentSectionId);
  document.addEventListener("click", event => {
    if (!event.target.closest?.("#productCategorySelect")) {
      closeProductCategoryDropdown();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeProductEditModal();
      closeProductCategoryDropdown();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeAdminPanel, { once: true });
} else {
  initializeAdminPanel();
}

function isAllowedAdminInteractionTarget(target) {
  return Boolean(
    target?.closest?.("input, textarea, select, option, button, label, [contenteditable='true'], .upload-box")
  );
}

function initAdminCopyProtection() {
  const blockIfProtected = event => {
    if (isAllowedAdminInteractionTarget(event.target)) return;
    event.preventDefault();
  };

  document.addEventListener("copy", blockIfProtected);
  document.addEventListener("cut", blockIfProtected);
  document.addEventListener("contextmenu", blockIfProtected);
  document.addEventListener("selectstart", blockIfProtected);
  document.addEventListener("dragstart", blockIfProtected);

  document.addEventListener("keydown", event => {
    if (isAllowedAdminInteractionTarget(event.target)) return;

    if ((event.ctrlKey || event.metaKey) && ["a", "c", "x", "u", "s", "p"].includes(event.key.toLowerCase())) {
      event.preventDefault();
    }
  });
}

/* =====================================================
   SIDEBAR NAVIGATION
===================================================== */
function showSection(id) {
  if (id !== currentSectionId) {
    resetSectionState(currentSectionId);
  }

  document.querySelectorAll(".section").forEach(section => {
    section.classList.add("hidden");
  });

  const active = document.getElementById(id);
  if (active) active.classList.remove("hidden");

  currentSectionId = id;
  setActiveNav(id);

  if (id === "addProduct" || id === "adminCategories" || id === "addCategory") {
    loadCategories();
  }
}

function setActiveNav(sectionId) {
  document.querySelectorAll(".sidebar li[data-section]").forEach(item => {
    item.classList.toggle("active-nav", item.dataset.section === sectionId);
  });
}

/* =====================================================
   LOGOUT
===================================================== */
function logout() {
  sessionStorage.removeItem("adminToken");
  window.location.href = "login.html";
}

function clearBannerPreviewObjectUrl() {
  if (!bannerPreviewObjectUrl) return;

  URL.revokeObjectURL(bannerPreviewObjectUrl);
  bannerPreviewObjectUrl = null;
}

function clearProductPreviewObjectUrl() {
  if (!productPreviewObjectUrl) return;

  URL.revokeObjectURL(productPreviewObjectUrl);
  productPreviewObjectUrl = null;
}

function resetBannerForm(options = {}) {
  const { saved = false } = options;
  const bannerTitle = document.getElementById("bannerTitle");
  const bannerSubtitle = document.getElementById("bannerSubtitle");
  const bannerMediaType = document.getElementById("bannerMediaType");
  const bannerMediaUrl = document.getElementById("bannerMediaUrl");
  const bannerMediaFile = document.getElementById("bannerMediaFile");
  const bannerPreviewPanel = document.getElementById("bannerPreviewPanel");
  const bannerPreviewMedia = document.getElementById("bannerPreviewMedia");
  const bannerPreviewTitle = document.getElementById("bannerPreviewTitle");
  const bannerPreviewSubtitle = document.getElementById("bannerPreviewSubtitle");

  if (bannerTitle) {
    bannerTitle.value = "";
  }

  if (bannerSubtitle) {
    bannerSubtitle.value = "";
  }

  if (bannerMediaType) {
    bannerMediaType.value = "none";
  }

  if (bannerMediaUrl) {
    bannerMediaUrl.value = "";
  }

  if (bannerMediaFile) {
    bannerMediaFile.value = "";
  }

  clearBannerPreviewObjectUrl();

  if (bannerPreviewPanel) {
    bannerPreviewPanel.classList.remove("has-media", "has-video");
  }

  if (bannerPreviewMedia) {
    bannerPreviewMedia.innerHTML = "";
  }

  if (bannerPreviewTitle) {
    bannerPreviewTitle.textContent = saved ? "Banner saved" : "Banner Preview";
  }

  if (bannerPreviewSubtitle) {
    bannerPreviewSubtitle.textContent = saved
      ? "Add new banner text or media whenever you want to update the storefront hero again."
      : "Enter a banner title, subtitle, and media to preview it here.";
  }
}

/* =====================================================
   DASHBOARD STATS
===================================================== */
async function loadStats() {
  try {
    const products = await fetch(`${API_URL}/products`).then(res => res.json());
    const categories = normalizeCategoryCollection(
      await fetch(`${API_URL}/categories`).then(res => res.json())
    );

    document.getElementById("totalProducts").innerText = products.length;
    document.getElementById("totalCategories").innerText = categories.length;
    const featuredSlots = document.getElementById("featuredSlots");
    if (featuredSlots) {
      featuredSlots.innerText = `${Math.min(products.length, 6)}/6`;
    }
  } catch (err) {
    console.error("Stats error:", err);
  }
}

/* =====================================================
   CHART
===================================================== */
async function loadChart() {
  try {
    const products = await fetch(`${API_URL}/products`).then(res => res.json());
    const categories = normalizeCategoryCollection(
      await fetch(`${API_URL}/categories`).then(res => res.json())
    );

    const ctx = document.getElementById("statsChart");
    if (!ctx) return;

    if (statsChart) {
      statsChart.destroy();
    }

    statsChart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["Products", "Categories"],
        datasets: [{
          label: "System Data",
          data: [products.length, categories.length],
          backgroundColor: ["#ff9900", "#00c6d7"],
          borderRadius: 12
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            ticks: { color: "#9db0c5" },
            grid: { color: "rgba(157, 176, 197, 0.15)" }
          },
          x: {
            ticks: { color: "#d9e3f0" },
            grid: { display: false }
          }
        }
      }
    });
  } catch (err) {
    console.error("Chart error:", err);
  }
}

/* =====================================================
   STORE BANNER
===================================================== */
async function loadBannerSettings() {
  try {
    const res = await fetch(`${API_URL}/banner`);
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error("Banner route missing. Restart the backend server.");
      }

      throw new Error("Banner request failed");
    }

    const banner = await res.json();
    bannerSettingsCache = banner;
  } catch (err) {
    console.error("Load banner error:", err);
  }
}

function setBannerForm(banner = {}) {
  const bannerTitle = document.getElementById("bannerTitle");
  const bannerSubtitle = document.getElementById("bannerSubtitle");
  const bannerMediaType = document.getElementById("bannerMediaType");
  const bannerMediaUrl = document.getElementById("bannerMediaUrl");
  const bannerMediaFile = document.getElementById("bannerMediaFile");

  if (bannerTitle) {
    bannerTitle.value = banner.title || "Welcome to DocMaker Store";
  }

  if (bannerSubtitle) {
    bannerSubtitle.value = banner.subtitle || "Best Deals. Best Prices.";
  }

  if (bannerMediaType) {
    bannerMediaType.value = banner.mediaType || "none";
  }

  if (bannerMediaUrl) {
    bannerMediaUrl.value = banner.mediaUrl || "";
  }

  if (bannerMediaFile) {
    bannerMediaFile.value = "";
  }

  clearBannerPreviewObjectUrl();
  previewBannerMedia();
}

function getBannerPreviewSource() {
  const bannerMediaFile = document.getElementById("bannerMediaFile");
  const bannerMediaUrl = document.getElementById("bannerMediaUrl");

  clearBannerPreviewObjectUrl();

  const file = bannerMediaFile?.files?.[0];
  if (file) {
    bannerPreviewObjectUrl = URL.createObjectURL(file);
    return bannerPreviewObjectUrl;
  }

  const mediaUrl = bannerMediaUrl?.value?.trim() || "";
  if (!mediaUrl) {
    return "";
  }

  return getAssetUrl(mediaUrl);
}

function previewBannerMedia() {
  const bannerPreviewPanel = document.getElementById("bannerPreviewPanel");
  const bannerPreviewMedia = document.getElementById("bannerPreviewMedia");
  const bannerPreviewTitle = document.getElementById("bannerPreviewTitle");
  const bannerPreviewSubtitle = document.getElementById("bannerPreviewSubtitle");
  const bannerTitle = document.getElementById("bannerTitle");
  const bannerSubtitle = document.getElementById("bannerSubtitle");
  const bannerMediaType = document.getElementById("bannerMediaType");

  if (!bannerPreviewPanel || !bannerPreviewMedia || !bannerPreviewTitle || !bannerPreviewSubtitle || !bannerMediaType) {
    return;
  }

  const title = bannerTitle?.value?.trim() || "Welcome to DocMaker Store";
  const subtitle = bannerSubtitle?.value?.trim() || "Best Deals. Best Prices.";
  const mediaType = bannerMediaType.value || "none";
  const mediaUrl = mediaType === "none" ? "" : getBannerPreviewSource();

  bannerPreviewTitle.textContent = title;
  bannerPreviewSubtitle.textContent = subtitle;
  bannerPreviewMedia.innerHTML = "";

  const hasMedia = Boolean(mediaType !== "none" && mediaUrl);
  bannerPreviewPanel.classList.toggle("has-media", hasMedia);
  bannerPreviewPanel.classList.toggle("has-video", mediaType === "video" && hasMedia);

  if (!hasMedia) {
    return;
  }

  if (mediaType === "video") {
    bannerPreviewMedia.innerHTML = `
      <video src="${mediaUrl}" autoplay muted loop playsinline controls></video>
    `;
    return;
  }

  bannerPreviewMedia.innerHTML = `
    <img src="${mediaUrl}" alt="${escapeHtml(title)}">
  `;
}

async function saveBanner() {
  const bannerTitle = document.getElementById("bannerTitle");
  const bannerSubtitle = document.getElementById("bannerSubtitle");
  const bannerMediaType = document.getElementById("bannerMediaType");
  const bannerMediaUrl = document.getElementById("bannerMediaUrl");
  const bannerMediaFile = document.getElementById("bannerMediaFile");

  const title = bannerTitle?.value?.trim() || "Welcome to DocMaker Store";
  const subtitle = bannerSubtitle?.value?.trim() || "Best Deals. Best Prices.";
  const mediaType = bannerMediaType?.value || "none";
  const mediaUrl = bannerMediaUrl?.value?.trim() || "";
  const mediaFile = bannerMediaFile?.files?.[0];

  const existingMediaUrl = bannerSettingsCache?.mediaUrl || "";
  const nextMediaUrl = mediaFile ? "__upload__" : mediaUrl || existingMediaUrl;

  if (mediaType !== "none" && !nextMediaUrl) {
    alert("Choose a banner URL or upload a file");
    return;
  }

  const formData = new FormData();
  formData.append("title", title);
  formData.append("subtitle", subtitle);
  formData.append("mediaType", mediaType);
  formData.append("mediaUrl", mediaUrl);

  if (mediaFile) {
    formData.append("media", mediaFile);
  }

  const res = await fetch(`${API_URL}/banner`, {
    method: "PUT",
    headers: {
      Authorization: adminToken
    },
    body: formData
  });

  if (!res.ok) {
    let errorMessage = "Banner update failed";

    try {
      const errorData = await res.json();
      if (errorData?.error) {
        errorMessage = errorData.error;
      }
    } catch {
      if (res.status === 404) {
        errorMessage = "Banner route not found. Restart the backend server and try again.";
      } else if (res.status === 401) {
        errorMessage = "Login expired. Please log in again.";
      }
    }

    alert(errorMessage);
    return;
  }

  const data = await res.json();
  bannerSettingsCache = data.banner;
  resetBannerForm({ saved: true });
  alert("Banner Updated");
}

/* =====================================================
   PRODUCTS
===================================================== */
async function loadProducts() {
  try {
    const res = await fetch(`${API_URL}/products`);
    const data = await res.json();
    productsCache = Array.isArray(data) ? data : [];

    const container = document.getElementById("productList");
    if (!container) return;

    if (!productsCache.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>No products yet</h3>
          <p>Add a product from the admin panel to populate this catalog.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = productsCache.map(renderProductItem).join("");
  } catch (err) {
    console.error("Load products error:", err);
  }
}

async function addProduct() {
  const name = document.getElementById("productName").value.trim();
  const category = normalizeCategoryName(document.getElementById("productCategory").value.trim());
  const image = document.getElementById("productImage").value.trim();
  const imageFile = document.getElementById("productImageFile")?.files?.[0] || null;
  const price = document.getElementById("productPrice").value.trim();
  const size = document.getElementById("productSize")?.value?.trim() || "";
  const link = document.getElementById("productLink").value.trim();
  const rating = normalizeRatingValue(document.getElementById("productRating")?.value);

  if (!category) {
    alert("Select a category");
    document.getElementById("productCategory")?.focus();
    return;
  }

  if (!image && !imageFile) {
    alert("Paste an image URL or choose an image");
    document.getElementById("productImage")?.focus();
    return;
  }

  const formData = new FormData();
  formData.append("name", name);
  formData.append("category", category);
  formData.append("price", price);
  formData.append("size", size);
  formData.append("link", link);
  formData.append("rating", String(rating));

  if (image) {
    formData.append("image", image);
  }

  if (imageFile) {
    formData.append("imageFile", imageFile);
  }

  const res = await fetch(`${API_URL}/products`, {
    method: "POST",
    headers: {
      Authorization: adminToken
    },
    body: formData
  });

  if (!res.ok) {
    alert("Product add failed");
    return;
  }

  alert("Product Added");
  resetProductForm();
  loadProducts();
  loadStats();
  loadChart();
}

async function deleteProduct(id) {
  await fetch(`${API_URL}/products/${id}`, {
    method: "DELETE",
    headers: { Authorization: adminToken }
  });

  if (editingProductId === id) {
    closeProductEditModal();
  }

  loadProducts();
  loadStats();
  loadChart();
}

function startEditProduct(productId) {
  const product = productsCache.find(item => item._id === productId);
  if (!product) return;

  editingProductId = productId;

  const modal = document.getElementById("productEditModal");
  const editProductName = document.getElementById("editProductName");
  const editProductPrice = document.getElementById("editProductPrice");
  const editProductSize = document.getElementById("editProductSize");

  if (editProductName) {
    editProductName.value = product.name || "";
  }

  if (editProductPrice) {
    editProductPrice.value = product.price || "";
  }

  if (editProductSize) {
    editProductSize.value = product.size || "";
  }

  setEditProductRating(product.rating || 0, true);

  if (modal) {
    modal.classList.remove("hidden");
  }

  if (editProductName) {
    editProductName.focus();
    editProductName.select();
  }
}

function closeProductEditModal(event) {
  if (event && event.target !== event.currentTarget) {
    return;
  }

  editingProductId = null;

  const modal = document.getElementById("productEditModal");
  const editProductName = document.getElementById("editProductName");
  const editProductPrice = document.getElementById("editProductPrice");
  const editProductSize = document.getElementById("editProductSize");

  if (modal) {
    modal.classList.add("hidden");
  }

  if (editProductName) {
    editProductName.value = "";
  }

  if (editProductPrice) {
    editProductPrice.value = "";
  }

  if (editProductSize) {
    editProductSize.value = "";
  }

  setEditProductRating(0, true);
}

async function saveProductEdit() {
  if (!editingProductId) return;

  const editProductName = document.getElementById("editProductName");
  const editProductPrice = document.getElementById("editProductPrice");
  const editProductSize = document.getElementById("editProductSize");
  const name = editProductName?.value?.trim() || "";
  const price = editProductPrice?.value?.trim() || "";
  const size = editProductSize?.value?.trim() || "";
  const rating = normalizeRatingValue(document.getElementById("editProductRating")?.value);

  if (!name) {
    alert("Enter product name");
    editProductName?.focus();
    return;
  }

  if (!price) {
    alert("Enter product price");
    editProductPrice?.focus();
    return;
  }

  const res = await fetch(`${API_URL}/products/${editingProductId}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: adminToken
    },
    body: JSON.stringify({ name, price, size, rating })
  });

  if (!res.ok) {
    let errorMessage = "Product update failed";

    try {
      const errorData = await res.json();
      if (errorData?.error) {
        errorMessage = errorData.error;
      }
    } catch {
      if (res.status === 404) {
        errorMessage = "Product update route not found. Restart the backend server and try again.";
      } else if (res.status === 401) {
        errorMessage = "Login expired. Please log in again.";
      }
    }

    alert(errorMessage);
    return;
  }

  closeProductEditModal();
  loadProducts();
  loadStats();
  loadChart();
  alert("Product Updated");
}

/* =====================================================
   CATEGORIES
===================================================== */
async function loadCategories(selectedProductCategory = "") {
  const currentProductCategory = selectedProductCategory || document.getElementById("productCategory")?.value || "";
  const res = await fetch(`${API_URL}/categories?ts=${Date.now()}`, {
    cache: "no-store"
  });
  const data = normalizeCategoryCollection(await res.json());
  categoriesCache = data;
  populateProductCategoryOptions(currentProductCategory);

  const containers = [
    document.getElementById("categoryList"),
    document.getElementById("addCategoryList")
  ].filter(Boolean);

  if (!containers.length) return;

  if (!data.length) {
    const emptyMarkup = `
        <div class="empty-state">
          <h3>No categories yet</h3>
          <p>Add a category from the admin panel to organize your storefront.</p>
        </div>
      `;
    containers.forEach(container => {
      container.innerHTML = emptyMarkup;
    });
    return;
  }

  const categoriesMarkup = data.map(renderCategoryItem).join("");
  containers.forEach(container => {
    container.innerHTML = categoriesMarkup;
  });
}

function resetCategoryForm() {
  const categoryName = document.getElementById("categoryName");
  const imageInput = document.getElementById("imageInput");
  const categorySubmitButton = document.getElementById("categorySubmitButton");
  const cancelCategoryButton = document.getElementById("cancelCategoryEdit");

  if (categoryName) {
    categoryName.value = "";
  }

  if (imageInput) {
    imageInput.value = "";
  }

  editingCategoryId = null;
  categoryReturnSection = null;
  setCategoryPreview("");

  if (categorySubmitButton) {
    categorySubmitButton.innerText = "Add Category";
  }

  if (cancelCategoryButton) {
    cancelCategoryButton.hidden = true;
  }
}

function setCategoryPreview(imageSrc) {
  const previewImage = document.getElementById("previewImage");
  const uploadBox = document.getElementById("uploadBox");

  if (!previewImage || !uploadBox) return;

  if (!imageSrc) {
    previewImage.removeAttribute("src");
    previewImage.style.display = "none";
    uploadBox.classList.remove("has-preview");
    return;
  }

  previewImage.src = imageSrc;
  previewImage.style.display = "block";
  uploadBox.classList.add("has-preview");
}

function startEditCategory(categoryId) {
  const category = categoriesCache.find(item => item._id === categoryId);
  if (!category) return;

  const categoryName = document.getElementById("categoryName");
  const categorySubmitButton = document.getElementById("categorySubmitButton");
  const cancelCategoryButton = document.getElementById("cancelCategoryEdit");
  const imageInput = document.getElementById("imageInput");

  categoryReturnSection = currentSectionId || "adminCategories";
  editingCategoryId = categoryId;

  if (categoryName) {
    categoryName.value = category.name || "";
  }

  if (imageInput) {
    imageInput.value = "";
  }

  if (categorySubmitButton) {
    categorySubmitButton.innerText = "Update Category";
  }

  if (cancelCategoryButton) {
    cancelCategoryButton.hidden = false;
  }

  setCategoryPreview(category.image ? getAssetUrl(category.image) : "");
  showSection("addCategory");
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (categoryName) {
    categoryName.focus();
  }
}

function cancelCategoryEdit() {
  const returnSection = categoryReturnSection;

  resetCategoryForm();

  if (returnSection) {
    showSection(returnSection);
    return;
  }

  const categoryName = document.getElementById("categoryName");
  if (categoryName) {
    categoryName.focus();
  }
}

function resetProductForm() {
  const fieldIds = ["productName", "productCategory", "productImage", "productPrice", "productSize", "productLink", "productImageFile"];
  const productPreview = document.getElementById("productPreview");
  const productPreviewPanel = document.getElementById("productPreviewPanel");
  const productImageFileName = document.getElementById("productImageFileName");

  fieldIds.forEach(id => {
    const field = document.getElementById(id);
    if (field) field.value = "";
  });

  clearProductPreviewObjectUrl();

  if (productPreview) {
    productPreview.removeAttribute("src");
    productPreview.style.display = "none";
  }

  if (productPreviewPanel) {
    productPreviewPanel.classList.remove("has-image");
  }

  if (productImageFileName) {
    productImageFileName.textContent = "No file chosen yet";
  }

  setProductRating(0, true);
  populateProductCategoryOptions("");
}

function setRatingFieldValue(fieldId, fieldContainerId, labelId, value, force = false) {
  const field = document.getElementById(fieldId);
  const fieldContainer = document.getElementById(fieldContainerId);
  const label = document.getElementById(labelId);
  if (!field || !fieldContainer || !label) return;

  const normalizedValue = normalizeRatingValue(value);
  const currentValue = normalizeRatingValue(field.value);
  const nextValue = force ? normalizedValue : (currentValue === normalizedValue ? 0 : normalizedValue);

  field.value = String(nextValue);
  fieldContainer.dataset.value = String(nextValue);
  label.textContent = getRatingLabel(nextValue);

  fieldContainer.querySelectorAll(".star-rating-btn").forEach((button, index) => {
    button.classList.toggle("active", index < nextValue);
  });
}

function setProductRating(value, force = false) {
  setRatingFieldValue("productRating", "productRatingField", "productRatingLabel", value, force);
}

function setEditProductRating(value, force = false) {
  setRatingFieldValue("editProductRating", "editProductRatingField", "editProductRatingLabel", value, force);
}

function resetSectionState(sectionId) {
  if (sectionId === "addCategory") {
    resetCategoryForm();
  }

  if (sectionId === "addProduct") {
    resetProductForm();
  }
}

function handleProductImageFileChange() {
  const productImageFile = document.getElementById("productImageFile");
  const productImageFileName = document.getElementById("productImageFileName");
  const selectedFile = productImageFile?.files?.[0] || null;

  if (productImageFileName) {
    productImageFileName.textContent = selectedFile
      ? selectedFile.name
      : "No file chosen yet";
  }

  previewProductImage();
}

function previewProductImage() {
  const productImage = document.getElementById("productImage");
  const productImageFile = document.getElementById("productImageFile");
  const productPreview = document.getElementById("productPreview");
  const productPreviewPanel = document.getElementById("productPreviewPanel");
  const imageUrl = productImage.value.trim();
  const selectedFile = productImageFile?.files?.[0] || null;

  if (!productPreview || !productPreviewPanel) return;

  const hidePreview = () => {
    clearProductPreviewObjectUrl();
    productPreview.removeAttribute("src");
    productPreview.style.display = "none";
    productPreviewPanel.classList.remove("has-image");
  };

  if (!imageUrl && !selectedFile) {
    hidePreview();
    return;
  }

  const previewSource = selectedFile
    ? (() => {
        clearProductPreviewObjectUrl();
        productPreviewObjectUrl = URL.createObjectURL(selectedFile);
        return productPreviewObjectUrl;
      })()
    : imageUrl;

  productPreview.src = previewSource;

  productPreview.onload = () => {
    productPreview.style.display = "block";
    productPreviewPanel.classList.add("has-image");
  };

  productPreview.onerror = () => {
    hidePreview();
  };
}

async function addCategory() {
  const categoryName = document.getElementById("categoryName");
  const imageInput = document.getElementById("imageInput");
  const name = categoryName.value.trim();
  const file = imageInput.files[0];
  const isEditing = Boolean(editingCategoryId);
  const returnSection = categoryReturnSection || "adminCategories";

  if (!name) {
    alert("Enter category name");
    categoryName.focus();
    return;
  }

  if (!isEditing && !file) {
    alert("Select category image");
    return;
  }

  const formData = new FormData();
  formData.append("name", name);
  if (file) {
    formData.append("image", file);
  }

  const endpoint = isEditing
    ? `${API_URL}/categories/${editingCategoryId}`
    : `${API_URL}/categories`;

  const res = await fetch(endpoint, {
    method: isEditing ? "PUT" : "POST",
    headers: { Authorization: adminToken },
    body: formData
  });

  if (!res.ok) {
    alert(isEditing ? "Category update failed" : "Category add failed");
    return;
  }

  const normalizedName = normalizeCategoryName(name);
  alert(isEditing ? "Category Updated" : "Category Added");
  resetCategoryForm();
  await loadCategories(normalizedName);
  loadStats();
  loadChart();

  if (isEditing) {
    showSection(returnSection);
    return;
  }

  categoryName.focus();
}

async function deleteCategory(id) {
  await fetch(`${API_URL}/categories/${id}`, {
    method: "DELETE",
    headers: { Authorization: adminToken }
  });

  if (editingCategoryId === id) {
    resetCategoryForm();
  }

  loadCategories();
  loadStats();
  loadChart();
}

/* =====================================================
   DRAG & DROP IMAGE UPLOAD
===================================================== */
function initDragDrop() {
  const uploadBox = document.getElementById("uploadBox");
  const imageInput = document.getElementById("imageInput");
  const previewImage = document.getElementById("previewImage");

  if (!uploadBox || !imageInput || !previewImage) return;

  uploadBox.addEventListener("click", () => imageInput.click());

  uploadBox.addEventListener("dragover", event => {
    event.preventDefault();
    uploadBox.classList.add("dragover");
  });

  uploadBox.addEventListener("dragleave", () => {
    uploadBox.classList.remove("dragover");
  });

  uploadBox.addEventListener("drop", event => {
    event.preventDefault();
    uploadBox.classList.remove("dragover");
    imageInput.files = event.dataTransfer.files;
    showPreview(imageInput.files[0]);
  });

  imageInput.addEventListener("change", () => {
    showPreview(imageInput.files[0]);
  });

  function showPreview(file) {
    if (!file) {
      previewImage.removeAttribute("src");
      previewImage.style.display = "none";
      uploadBox.classList.remove("has-preview");
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      previewImage.src = event.target.result;
      previewImage.style.display = "block";
      uploadBox.classList.add("has-preview");
    };
    reader.readAsDataURL(file);
  }
}
