/* =========================================================
   Paper & Pine — shared JavaScript
   Written in plain, beginner-friendly JavaScript.
   Each step is commented so it is easy to follow and change.
   ========================================================= */

// Every book in the shop. The cart uses this list to look up
// titles, authors, prices and cover colours.
const BOOKS = [
  { id: 1, title: "The Midnight Library", author: "Matt Haig", category: "Fiction", price: 14.99, cover: "midnight" },
  { id: 2, title: "Atomic Habits", author: "James Clear", category: "Self-Help", price: 18.5, cover: "habit" },
  { id: 3, title: "Where the Crawdads Sing", author: "Delia Owens", category: "Fiction", price: 12.99, cover: "marsh" },
  { id: 4, title: "The Song of Achilles", author: "Madeline Miller", category: "Fantasy", price: 15.0, cover: "achilles" },
  { id: 5, title: "Sapiens", author: "Yuval Noah Harari", category: "History", price: 19.99, cover: "sapiens" },
  { id: 6, title: "The Psychology of Money", author: "Morgan Housel", category: "Business", price: 16.0, cover: "money" },
  { id: 7, title: "Klara and the Sun", author: "Kazuo Ishiguro", category: "Sci-Fi", price: 13.5, cover: "klara" },
  { id: 8, title: "The House in the Cerulean Sea", author: "TJ Klune", category: "Fantasy", price: 14.25, cover: "cerulean" },
  { id: 9, title: "Lessons in Chemistry", author: "Bonnie Garmus", category: "Fiction", price: 17.0, cover: "chemistry" },
  { id: 10, title: "Deep Work", author: "Cal Newport", category: "Self-Help", price: 18.0, cover: "deepwork" },
  { id: 11, title: "The Seven Husbands of Evelyn Hugo", author: "Taylor Jenkins Reid", category: "Fiction", price: 13.99, cover: "evelyn" },
  { id: 12, title: "Dune", author: "Frank Herbert", category: "Sci-Fi", price: 11.99, cover: "dune" }
];

const CART_KEY = "paperAndPineCart";
const FREE_SHIPPING_AT = 35;
const SHIPPING_FEE = 4.99;

// The cart is an object like { "1": 2, "5": 1 }.
// The key is the book id and the value is the quantity.
let cart = readCart();

/* ---------- Small helpers ---------- */

// Read the cart from the browser's localStorage.
function readCart() {
  try {
    const saved = localStorage.getItem(CART_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch (error) {
    // Some browsers block storage. The cart still works for this page.
    return {};
  }
}

// Save the cart so it survives page reloads.
function writeCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch (error) {
    // Ignore storage errors (for example, in private browsing).
  }
}

// Add up all quantities, e.g. { 1: 2, 5: 1 } becomes 3.
function cartItemCount() {
  let total = 0;
  for (const id in cart) {
    total = total + cart[id];
  }
  return total;
}

// Format a number as US dollars: 14.5 -> "$14.50"
function money(amount) {
  return "$" + amount.toFixed(2);
}

// Find one book in the BOOKS list by its id.
function findBook(id) {
  return BOOKS.find(function (book) {
    return book.id === Number(id);
  });
}

/* ---------- Cart badge in the header ---------- */

function updateCartCount() {
  const count = cartItemCount();
  const badges = document.querySelectorAll("[data-cart-count]");

  badges.forEach(function (badge) {
    badge.textContent = count;
    badge.classList.toggle("is-empty", count === 0);
  });
}

/* ---------- Toast message ---------- */

let toastTimer;

// Show a small message at the bottom of the screen for a moment.
function showToast(message) {
  let toast = document.querySelector(".toast");

  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }

  toast.innerHTML = '<span class="toast-dot">✓</span> ' + message;
  toast.classList.add("is-visible");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove("is-visible");
  }, 2600);
}

/* ---------- Adding books to the cart ---------- */

function addToCart(id) {
  const book = findBook(id);
  if (!book) return;

  cart[id] = (cart[id] || 0) + 1;
  writeCart();
  updateCartCount();
  renderCartPage();

  showToast("“" + book.title + "” added to your cart");
}

// One click listener for every "Add" button on any page.
document.addEventListener("click", function (event) {
  const addButton = event.target.closest("[data-add-to-cart]");
  if (!addButton) return;

  addToCart(addButton.getAttribute("data-add-to-cart"));
});

/* ---------- Cart page ---------- */

function renderCartPage() {
  const itemsElement = document.getElementById("cartItems");
  if (!itemsElement) return; // We are not on the cart page.

  const ids = Object.keys(cart);
  const filled = document.getElementById("cartFilled");
  const empty = document.getElementById("cartEmpty");

  // No items? Show the friendly empty state.
  if (ids.length === 0) {
    itemsElement.innerHTML = "";
    filled.hidden = true;
    empty.hidden = false;
    return;
  }

  filled.hidden = false;
  empty.hidden = true;

  let subtotal = 0;
  let rows = "";

  ids.forEach(function (id) {
    const book = findBook(id);
    if (!book) return;

    const quantity = cart[id];
    const lineTotal = book.price * quantity;
    subtotal = subtotal + lineTotal;

    rows +=
      '<article class="cart-item">' +
        '<div class="cover cover--' + book.cover + ' cover--small">' +
          '<span class="cover-title">' + book.title + "</span>" +
          '<span class="cover-author">' + book.author + "</span>" +
        "</div>" +
        '<div class="cart-item-info">' +
          '<p class="book-cat">' + book.category + "</p>" +
          "<h3>" + book.title + "</h3>" +
          '<p class="book-author">' + book.author + "</p>" +
          '<button class="remove-btn" type="button" data-action="remove" data-id="' + book.id + '">Remove</button>' +
        "</div>" +
        '<div class="qty">' +
          '<button type="button" data-action="decrease" data-id="' + book.id + '" aria-label="Decrease quantity of ' + book.title + '">−</button>' +
          "<span>" + quantity + "</span>" +
          '<button type="button" data-action="increase" data-id="' + book.id + '" aria-label="Increase quantity of ' + book.title + '">+</button>' +
        "</div>" +
        '<p class="cart-line-price">' + money(lineTotal) + "</p>" +
      "</article>";
  });

  itemsElement.innerHTML = rows;

  // Work out shipping and the final total.
  const shipping = subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;

  document.getElementById("subtotalValue").textContent = money(subtotal);
  document.getElementById("shippingValue").textContent = shipping === 0 ? "Free" : money(shipping);
  document.getElementById("totalValue").textContent = money(total);

  // Update the "free shipping" progress bar.
  const remaining = FREE_SHIPPING_AT - subtotal;
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_AT) * 100);

  document.getElementById("shippingNote").innerHTML =
    remaining > 0
      ? "You're <strong>" + money(remaining) + "</strong> away from free shipping."
      : "You've unlocked <strong>free shipping</strong>!";

  document.getElementById("shippingBar").style.width = progress + "%";
}

// Buttons inside the cart (plus, minus, remove).
const cartItemsElement = document.getElementById("cartItems");

if (cartItemsElement) {
  cartItemsElement.addEventListener("click", function (event) {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const id = button.getAttribute("data-id");
    const action = button.getAttribute("data-action");

    if (action === "increase") {
      cart[id] = cart[id] + 1;
    } else if (action === "decrease") {
      cart[id] = cart[id] - 1;
      if (cart[id] <= 0) delete cart[id];
    } else if (action === "remove") {
      delete cart[id];
      showToast("Book removed from your cart");
    }

    writeCart();
    updateCartCount();
    renderCartPage();
  });
}

// The checkout button is a demo, so we just show a friendly message.
const checkoutButton = document.getElementById("checkoutBtn");

if (checkoutButton) {
  checkoutButton.addEventListener("click", function () {
    showToast("This is a demo shop — checkout isn't connected yet.");
  });
}

/* ---------- Mobile menu ---------- */

const menuToggle = document.getElementById("menuToggle");
const siteNav = document.getElementById("siteNav");

if (menuToggle && siteNav) {
  menuToggle.addEventListener("click", function () {
    const isOpen = siteNav.classList.toggle("is-open");
    menuToggle.classList.toggle("is-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  });

  // Close the menu after choosing a link.
  siteNav.addEventListener("click", function (event) {
    if (event.target.tagName === "A") {
      siteNav.classList.remove("is-open");
      menuToggle.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open menu");
    }
  });
}

/* ---------- Shop page: search, category filter, sorting ---------- */

const bookGrid = document.getElementById("bookGrid");

if (bookGrid) {
  const cards = Array.from(bookGrid.querySelectorAll(".book-card"));
  const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const searchInput = document.getElementById("shopSearch");
  const sortSelect = document.getElementById("sortSelect");
  const resultCount = document.getElementById("resultCount");
  const emptyState = document.getElementById("emptyState");
  const clearButton = document.getElementById("clearFilters");

  let activeCategory = "all";

  function showMatchingBooks() {
    const query = searchInput.value.trim().toLowerCase();
    let shown = 0;

    cards.forEach(function (card) {
      const matchesCategory =
        activeCategory === "all" || card.dataset.category === activeCategory;
      const searchText = (card.dataset.title + " " + card.dataset.author).toLowerCase();
      const matchesSearch = searchText.includes(query);
      const visible = matchesCategory && matchesSearch;

      card.hidden = !visible;
      if (visible) shown = shown + 1;
    });

    resultCount.textContent = shown + (shown === 1 ? " book" : " books");
    emptyState.hidden = shown !== 0;
  }

  function chooseCategory(category) {
    activeCategory = category;

    filterButtons.forEach(function (button) {
      button.classList.toggle("is-active", button.dataset.category === category);
    });

    showMatchingBooks();
  }

  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      chooseCategory(button.dataset.category);
    });
  });

  searchInput.addEventListener("input", showMatchingBooks);

  sortSelect.addEventListener("change", function () {
    const order = sortSelect.value;
    const sorted = cards.slice();

    sorted.sort(function (a, b) {
      if (order === "price-low") return Number(a.dataset.price) - Number(b.dataset.price);
      if (order === "price-high") return Number(b.dataset.price) - Number(a.dataset.price);
      if (order === "title") return a.dataset.title.localeCompare(b.dataset.title);
      return Number(a.dataset.order) - Number(b.dataset.order);
    });

    sorted.forEach(function (card) {
      bookGrid.appendChild(card);
    });
  });

  if (clearButton) {
    clearButton.addEventListener("click", function () {
      searchInput.value = "";
      sortSelect.value = "featured";
      sortSelect.dispatchEvent(new Event("change"));
      chooseCategory("all");
    });
  }

  // Read ?category= and ?q= from the address bar so links can pre-filter.
  const params = new URLSearchParams(window.location.search);
  const categoryParam = params.get("category");
  const searchParam = params.get("q");

  if (searchParam) searchInput.value = searchParam;

  if (categoryParam) {
    const match = filterButtons.find(function (button) {
      return button.dataset.category.toLowerCase() === categoryParam.toLowerCase();
    });
    chooseCategory(match ? match.dataset.category : "all");
  } else {
    showMatchingBooks();
  }
}

/* ---------- Newsletter form ---------- */

const newsletterForm = document.getElementById("newsletterForm");

if (newsletterForm) {
  newsletterForm.addEventListener("submit", function (event) {
    event.preventDefault(); // Stop the page from reloading.

    const emailInput = document.getElementById("newsletterEmail");
    const note = document.getElementById("newsletterNote");
    const email = emailInput.value.trim();

    if (email === "" || !email.includes("@") || !email.includes(".")) {
      note.textContent = "Please enter a valid email address.";
      note.classList.add("form-note--error");
      note.classList.remove("form-note--success");
      emailInput.focus();
      return;
    }

    note.textContent = "You're in! Look out for our next letter.";
    note.classList.add("form-note--success");
    note.classList.remove("form-note--error");
    newsletterForm.reset();
  });
}

/* ---------- Page start ---------- */

updateCartCount();
renderCartPage();

// Put the current year in the footer automatically.
const yearElement = document.getElementById("year");
if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

