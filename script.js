const products = {
  shaft: {
    name: "Precision Shaft Component",
    material: "Stainless Steel",
    dimensions: "Length 50 mm, Diameter 10 mm",
    price: "Rs. 500",
    image: "assets/cnc-components.png",
    description: "A CNC turned shaft component used in automotive assemblies where dimensional consistency and finish quality are important."
  },
  bush: {
    name: "Machined Bush Component",
    material: "Alloy Steel",
    dimensions: "Custom OD, ID, and length",
    price: "On request",
    image: "assets/cnc-components.png",
    description: "Precision-machined bush component for engineering and automotive fitment applications."
  },
  collar: {
    name: "Automotive Collar Component",
    material: "Mild Steel / Stainless Steel",
    dimensions: "As per drawing",
    price: "On request",
    image: "assets/cnc-components.png",
    description: "Custom collar component manufactured through CNC turning and finishing as per customer drawing requirements."
  }
};

const menuButton = document.querySelector(".menu-toggle");

if (menuButton) {
  menuButton.addEventListener("click", () => {
    const isOpen = document.body.classList.toggle("nav-open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.textContent = isOpen ? "Close" : "Menu";
  });
}

document.querySelectorAll(".site-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    document.body.classList.remove("nav-open");
    if (menuButton) {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.textContent = "Menu";
    }
  });
});

const detailsRoot = document.querySelector("[data-product-detail]");

if (detailsRoot) {
  const params = new URLSearchParams(window.location.search);
  const key = params.get("id") || "shaft";
  const product = products[key] || products.shaft;

  document.title = `${product.name} | SHREE JAYA DURGA TOOLS`;
  detailsRoot.querySelector("[data-name]").textContent = product.name;
  detailsRoot.querySelectorAll("[data-description]").forEach((element) => {
    element.textContent = product.description;
  });
  detailsRoot.querySelector("[data-material]").textContent = product.material;
  detailsRoot.querySelector("[data-dimensions]").textContent = product.dimensions;
  detailsRoot.querySelector("[data-price]").textContent = product.price;
  detailsRoot.querySelector("[data-image]").src = product.image;
  detailsRoot.querySelector("[data-image]").alt = product.name;
}

const contactForm = document.querySelector("[data-contact-form]");
const formStatus = document.querySelector("[data-form-status]");

if (contactForm && formStatus) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(contactForm).entries());
    const inquiries = JSON.parse(localStorage.getItem("sjdtInquiries") || "[]");
    inquiries.push({ ...data, createdAt: new Date().toISOString() });
    localStorage.setItem("sjdtInquiries", JSON.stringify(inquiries));
    contactForm.reset();
    formStatus.textContent = "Thank you. Your inquiry has been recorded for follow-up.";
  });
}
