/* =========================================================
   Book Fair — shared JavaScript
   Plain vanilla JavaScript, no frameworks or build step.
   ========================================================= */

(function () {
    "use strict";

    /* ---------- Data and shared settings ---------- */

    var data = window.BOOK_DATA || { books: [], summaries: [] };
    var BOOKS = Array.isArray(data.books) ? data.books : [];
    var SUMMARIES = Array.isArray(data.summaries) ? data.summaries : [];

    var CART_KEY = "bookFairCart";
    var BORROW_KEY = "bookFairBorrowed";
    var ORDER_KEY = "bookFairOrders";
    var INVENTORY_KEY = "bookFairInventory";
    var DEFAULT_STOCK = 10;
    var LOW_STOCK_AT = 3;
    var FREE_SHIPPING_AT = 35;
    var SHIPPING_FEE = 4.99;
    var LOAN_DAYS = 14;

    // localStorage can be blocked in some browsers or private windows.
    // This object keeps the site working for the current page when that happens.
    var memoryStore = {};

    var featuredIds = [
        "fantasy-fourth-wing",
        "romance-the-seven-year-slip",
        "crime-a-good-girl-s-guide-to-murder",
        "selfImprovement-atomic-habits",
        "philosophy-meditations",
        "history-ancient-egypt",
        "programming-clean-code",
        "fantasy-the-cruel-prince"
    ];

    var curatedIds = featuredIds.concat([
        "fantasy-dune",
        "fantasy-harry-potter-and-the-philosopher-s-stone",
        "romance-book-lovers",
        "romance-funny-story",
        "crime-the-naturals",
        "crime-the-reappearance-of-rachel-price",
        "selfImprovement-the-midnight-library",
        "selfImprovement-quiet",
        "philosophy-the-art-of-war",
        "philosophy-the-republic",
        "history-salt-a-world-history",
        "history-ancient-egypt",
        "programming-refactoring",
        "programming-introduction-to-algorithms"
    ]);

    /* ---------- Small helpers ---------- */

    function $(selector, root) {
        return (root || document).querySelector(selector);
    }

    function $$(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }

    function escapeHtml(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function normalizeText(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim();
    }

    function formatPrice(value) {
        return "$" + (Number(value) || 0).toFixed(2);
    }

    function findBook(id) {
        return BOOKS.find(function (book) {
            return book.id === id;
        });
    }

    function findBookByTitle(title) {
        var wanted = normalizeText(title);
        return BOOKS.find(function (book) {
            return normalizeText(book.title) === wanted;
        });
    }

    function findSummaryByTitle(title) {
        var wanted = normalizeText(title);
        return SUMMARIES.find(function (summary) {
            return normalizeText(summary.title) === wanted;
        });
    }

    function genreClassFromKey(key) {
        return String(key || "")
            .replace(/([a-z])([A-Z])/g, "$1-$2")
            .toLowerCase();
    }

    function genreClassFromLabel(label) {
        var map = {
            "fantasy": "fantasy",
            "romance": "romance",
            "crime": "crime",
            "self improvement": "self-improvement",
            "philosophy": "philosophy",
            "history": "history",
            "programming": "programming"
        };
        return map[String(label || "").toLowerCase()] || "";
    }

    function formatDate(date) {
        return date.toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    /* ---------- Storage ---------- */

    function readStore(key) {
        try {
            var raw = window.localStorage.getItem(key);
            if (!raw) {
                return memoryStore[key] ? memoryStore[key].slice() : [];
            }
            var parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return memoryStore[key] ? memoryStore[key].slice() : [];
        }
    }

    function writeStore(key, value) {
        memoryStore[key] = value.slice();
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            // The in-memory copy still works for this visit.
        }
    }

    function getCart() {
        return readStore(CART_KEY).filter(function (entry) {
            return entry && entry.id && Number(entry.qty) > 0 && findBook(entry.id);
        });
    }

    function saveCart(cart) {
        writeStore(CART_KEY, cart);
        notifyShelfChanged();
    }

    function getBorrowed() {
        return readStore(BORROW_KEY).filter(function (entry) {
            return entry && entry.id && findBook(entry.id);
        });
    }

    function saveBorrowed(borrowed) {
        writeStore(BORROW_KEY, borrowed);
        notifyShelfChanged();
    }

    /* ---------- Orders and inventory ---------- */

    function readObjectStore(key) {
        try {
            var raw = window.localStorage.getItem(key);
            if (!raw) {
                return memoryStore[key] ? JSON.parse(JSON.stringify(memoryStore[key])) : {};
            }
            var parsed = JSON.parse(raw);
            return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            return memoryStore[key] ? JSON.parse(JSON.stringify(memoryStore[key])) : {};
        }
    }

    function writeObjectStore(key, value) {
        memoryStore[key] = JSON.parse(JSON.stringify(value));
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            // The in-memory copy still works for this visit.
        }
    }

    // Prices and stock live in one small object so the shop remembers edits.
    // Books without an override keep their catalog price and start at 10 copies.
    function getInventory() {
        var stored = readObjectStore(INVENTORY_KEY);
        var inventory = {};

        BOOKS.forEach(function (book) {
            var entry = stored[book.id] || {};
            var price = Number(entry.price);
            var stock = Number(entry.stock);

            inventory[book.id] = {
                price: isFinite(price) && price >= 0 ? price : Number(book.price),
                stock: isFinite(stock) && stock >= 0 ? Math.floor(stock) : DEFAULT_STOCK
            };
        });

        return inventory;
    }

    function saveInventory(inventory) {
        writeObjectStore(INVENTORY_KEY, inventory);
    }

    // Copy managed values onto the catalog objects so every card, cart line,
    // and summary uses the same price and stock.
    function applyInventory() {
        var inventory = getInventory();
        BOOKS.forEach(function (book) {
            book.price = inventory[book.id].price;
            book.stock = inventory[book.id].stock;
        });
    }

    function stockFor(book) {
        return book ? Math.max(0, Math.floor(Number(book.stock) || 0)) : 0;
    }

    function getOrders() {
        return readStore(ORDER_KEY)
            .filter(function (order) {
                return order && order.number;
            })
            .map(function (order) {
                order.status = order.status === "fulfilled" ? "fulfilled" : "pending";
                order.items = Array.isArray(order.items) ? order.items : [];
                return order;
            });
    }

    function saveOrders(orders) {
        writeStore(ORDER_KEY, orders);
    }

    function makeOrderNumber(orders) {
        var number;
        do {
            number =
                "BF-" +
                Date.now().toString(36).toUpperCase().slice(-5) +
                "-" +
                Math.floor(1000 + Math.random() * 9000);
        } while (
            orders.some(function (order) {
                return order.number === number;
            })
        );
        return number;
    }

    function orderItemCount(order) {
        return order.items.reduce(function (total, item) {
            return total + (Number(item.qty) || 0);
        }, 0);
    }

    function statusLabel(status) {
        return status === "fulfilled" ? "Fulfilled" : "Pending";
    }

    function placeOrder() {
        var cart = getCart();
        if (cart.length === 0) {
            return null;
        }

        var inventory = getInventory();
        var items = [];
        var problem = "";

        cart.forEach(function (entry) {
            var book = findBook(entry.id);
            var qty = Math.floor(Number(entry.qty) || 0);
            if (!book || qty < 1) return;

            var stock = inventory[book.id].stock;
            if (qty > stock) {
                problem = book.title + " only has " + stock + " left.";
                return;
            }

            items.push({
                id: book.id,
                title: book.title,
                image: book.image,
                price: inventory[book.id].price,
                qty: qty
            });
        });

        if (problem || items.length === 0) {
            showToast(
                "Stock changed",
                problem || "One of those books is no longer available.",
                "error"
            );
            document.dispatchEvent(new CustomEvent("inventory:changed"));
            return null;
        }

        var subtotal = items.reduce(function (total, item) {
            return total + item.price * item.qty;
        }, 0);
        var shipping = subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING_FEE;
        var orders = getOrders();

        var order = {
            number: makeOrderNumber(orders),
            placedAt: new Date().toISOString(),
            status: "pending",
            items: items,
            subtotal: Math.round(subtotal * 100) / 100,
            shipping: Math.round(shipping * 100) / 100,
            total: Math.round((subtotal + shipping) * 100) / 100
        };

        orders.push(order);
        saveOrders(orders);

        items.forEach(function (item) {
            inventory[item.id].stock = Math.max(0, inventory[item.id].stock - item.qty);
        });
        saveInventory(inventory);
        applyInventory();

        saveCart([]);
        return order;
    }

    function reorder(orderNumber) {
        var order = getOrders().find(function (entry) {
            return entry.number === orderNumber;
        });
        if (!order) return;

        var inventory = getInventory();
        var cart = getCart();
        var added = 0;
        var skipped = [];

        order.items.forEach(function (item) {
            var book = findBook(item.id);
            if (!book) {
                skipped.push(item.title);
                return;
            }

            var existing = cart.find(function (entry) {
                return entry.id === item.id;
            });
            var current = existing ? Number(existing.qty) || 0 : 0;
            var stock = inventory[book.id] ? inventory[book.id].stock : 0;
            var room = Math.max(0, stock - current);
            var qty = Math.min(Math.floor(Number(item.qty) || 0), room);

            if (qty <= 0) {
                skipped.push(book.title);
                return;
            }

            if (existing) {
                existing.qty = current + qty;
            } else {
                cart.push({ id: book.id, qty: qty });
            }
            added += qty;
        });

        if (added === 0) {
            showToast("Could not reorder", "Those titles are out of stock right now.", "error");
            return;
        }

        saveCart(cart);

        if (skipped.length) {
            showToast(
                "Added what we could",
                added + " book(s) added. Out of stock: " + skipped.slice(0, 2).join(", ") + (skipped.length > 2 ? "…" : "") + ".",
                "error"
            );
        } else {
            showToast("Back in your cart", added + " book(s) from order " + orderNumber + " were added.");
        }
    }

    function fulfillOrder(orderNumber) {
        var orders = getOrders();
        var order = orders.find(function (entry) {
            return entry.number === orderNumber;
        });
        if (!order || order.status === "fulfilled") return;

        order.status = "fulfilled";
        saveOrders(orders);
        showToast("Order fulfilled", orderNumber + " is marked as fulfilled.");
        document.dispatchEvent(new CustomEvent("orders:changed"));
    }

    function saveInventoryRow(button) {
        var row = button.closest(".inventory-row");
        if (!row) return;

        var id = button.getAttribute("data-save-inventory");
        var book = findBook(id);
        var priceInput = row.querySelector("[data-price-input]");
        var stockInput = row.querySelector("[data-stock-input]");
        if (!book || !priceInput || !stockInput) return;

        var price = Number(priceInput.value);
        var stock = Number(stockInput.value);

        if (!isFinite(price) || price < 0 || price > 9999) {
            showToast("Check the price", "Use a price between $0.00 and $9,999.00.", "error");
            priceInput.focus();
            return;
        }

        if (!isFinite(stock) || stock < 0 || stock > 9999 || Math.floor(stock) !== stock) {
            showToast("Check the stock", "Use a whole number between 0 and 9,999.", "error");
            stockInput.focus();
            return;
        }

        var inventory = getInventory();
        inventory[id] = {
            price: Math.round(price * 100) / 100,
            stock: stock
        };
        saveInventory(inventory);
        applyInventory();

        showToast(
            "Saved",
            book.title + " is now " + formatPrice(price) + " with " + stock + " in stock."
        );
        document.dispatchEvent(new CustomEvent("inventory:changed"));
    }

    function shelfCount() {
        var cartCount = getCart().reduce(function (total, entry) {
            return total + Number(entry.qty);
        }, 0);
        return cartCount + getBorrowed().length;
    }

    function updateShelfCount() {
        var count = shelfCount();
        $$("[data-shelf-count]").forEach(function (badge) {
            badge.textContent = count;
        });
    }

    function notifyShelfChanged() {
        updateShelfCount();
        document.dispatchEvent(new CustomEvent("shelf:changed"));
    }

    /* ---------- Toast messages ---------- */

    function showToast(title, message, type) {
        var stack = $(".toast-stack");
        if (!stack) {
            stack = document.createElement("div");
            stack.className = "toast-stack";
            stack.setAttribute("aria-live", "polite");
            document.body.appendChild(stack);
        }

        var toast = document.createElement("div");
        toast.className = "toast" + (type === "error" ? " toast-error" : "");
        toast.setAttribute("role", "status");
        toast.innerHTML =
            '<span class="toast-mark" aria-hidden="true">' +
            (type === "error" ? "!" : '<span class="mark-check"></span>') +
            "</span>" +
            '<span class="toast-copy">' +
            "<strong>" + escapeHtml(title) + "</strong>" +
            "<span>" + escapeHtml(message) + "</span>" +
            "</span>";

        stack.appendChild(toast);

        window.setTimeout(function () {
            toast.classList.add("is-leaving");
        }, 3200);

        window.setTimeout(function () {
            toast.remove();
        }, 3500);
    }

    /* ---------- Cart and borrowing actions ---------- */

    function addToCart(id) {
        var book = findBook(id);
        if (!book) return;

        var stock = stockFor(book);
        if (stock <= 0) {
            showToast("Out of stock", book.title + " is not available right now.", "error");
            return;
        }

        var cart = getCart();
        var existing = cart.find(function (entry) {
            return entry.id === id;
        });
        var current = existing ? Number(existing.qty) || 0 : 0;

        if (current + 1 > stock) {
            showToast(
                "Stock limit",
                "Only " + stock + " cop" + (stock === 1 ? "y" : "ies") + " of " + book.title + " are available.",
                "error"
            );
            return;
        }

        if (existing) {
            existing.qty = current + 1;
        } else {
            cart.push({ id: id, qty: 1 });
        }

        saveCart(cart);
        showToast("Added to cart", book.title + " is waiting on your shelf.");
    }

    function changeCartQuantity(id, change) {
        var cart = getCart();
        var item = cart.find(function (entry) {
            return entry.id === id;
        });
        if (!item) return;

        var book = findBook(id);
        var stock = stockFor(book);
        var next = Number(item.qty) + change;

        if (change > 0 && next > stock) {
            showToast(
                "Stock limit",
                "Only " + stock + " cop" + (stock === 1 ? "y" : "ies") + " of " + (book ? book.title : "this book") + " are available.",
                "error"
            );
            return;
        }

        item.qty = next;

        if (item.qty < 1) {
            cart = cart.filter(function (entry) {
                return entry.id !== id;
            });
        }

        saveCart(cart);
    }

    function removeFromCart(id) {
        var book = findBook(id);
        var cart = getCart().filter(function (entry) {
            return entry.id !== id;
        });
        saveCart(cart);

        if (book) {
            showToast("Removed from cart", book.title + " was taken off your shelf.");
        }
    }

    function clearCart() {
        saveCart([]);
        showToast("Cart cleared", "Your shelf has room for something new.");
    }

    function borrowBook(id) {
        var book = findBook(id);
        if (!book) return;

        var borrowed = getBorrowed();
        var alreadyBorrowed = borrowed.some(function (entry) {
            return entry.id === id;
        });

        if (alreadyBorrowed) {
            showToast("Already borrowed", "This copy is already on your borrowed shelf.");
            return;
        }

        borrowed.push({
            id: id,
            borrowedAt: new Date().toISOString()
        });
        saveBorrowed(borrowed);
        showToast("Borrowed for 14 days", book.title + " is now on your shelf.");
    }

    function returnBook(id) {
        var book = findBook(id);
        var borrowed = getBorrowed().filter(function (entry) {
            return entry.id !== id;
        });
        saveBorrowed(borrowed);

        if (book) {
            showToast("Book returned", book.title + " has left your borrowed shelf.");
        }
    }

    /* ---------- Navigation ---------- */

    function initNavigation() {
        var page = document.body.getAttribute("data-page");
        var nav = $("#site-nav");
        var toggle = $(".nav-toggle");

        $$(".site-nav a").forEach(function (link) {
            var isCurrent = link.getAttribute("data-nav") === page;
            link.classList.toggle("is-active", isCurrent);
            if (isCurrent) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });

        if (!nav || !toggle) return;

        function closeMenu() {
            nav.classList.remove("is-open");
            toggle.setAttribute("aria-expanded", "false");
        }

        toggle.addEventListener("click", function () {
            var willOpen = !nav.classList.contains("is-open");
            nav.classList.toggle("is-open", willOpen);
            toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
        });

        $$("a", nav).forEach(function (link) {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") closeMenu();
        });

        document.addEventListener("click", function (event) {
            if (!nav.contains(event.target) && !toggle.contains(event.target)) {
                closeMenu();
            }
        });
    }

    /* ---------- Genre video previews ---------- */

    function initGenreVideos() {
        if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return;
        }

        $$(".genre-card").forEach(function (card) {
            var video = $(".genre-video", card);
            if (!video) return;

            var loaded = false;

            function start() {
                if (!loaded) {
                    video.src = video.getAttribute("data-src");
                    loaded = true;
                }
                card.classList.add("is-playing");
                var playing = video.play();
                if (playing && playing.catch) {
                    playing.catch(function () {});
                }
            }

            function stop() {
                video.pause();
                card.classList.remove("is-playing");
            }

            card.addEventListener("mouseenter", start);
            card.addEventListener("mouseleave", stop);
            card.addEventListener("focusin", start);
            card.addEventListener("focusout", stop);
        });
    }

    /* ---------- Reusable book card ---------- */

    function stockNote(book) {
        var stock = stockFor(book);
        if (stock <= 0) {
            return '<p class="stock-note is-out">Out of stock</p>';
        }
        if (stock <= LOW_STOCK_AT) {
            return '<p class="stock-note is-low">Only ' + stock + " left</p>";
        }
        return "";
    }

    function bookCard(book) {
        var genreClass = genreClassFromKey(book.genreKey);
        var title = escapeHtml(book.title);
        var summarySearch = encodeURIComponent(book.title);
        var stock = stockFor(book);
        var soldOut = stock <= 0;
        var summaryLink = book.summary
            ? '<a class="card-summary-link" href="summaries.html?q=' + summarySearch + '">Read the summary <span aria-hidden="true">→</span></a>'
            : "";

        return (
            '<article class="book-card" data-book-id="' + escapeHtml(book.id) + '">' +
            '<div class="book-cover">' +
            '<img src="' + escapeHtml(book.image) + '" alt="Cover of ' + title + '" loading="lazy">' +
            "</div>" +
            '<div class="book-card-body">' +
            '<div class="book-meta">' +
            '<span class="genre-chip genre-' + genreClass + '">' + escapeHtml(book.genre) + "</span>" +
            '<span class="book-price">' + formatPrice(book.price) + "</span>" +
            "</div>" +
            '<h3 class="book-title">' + title + "</h3>" +
            (book.author ? '<p class="book-author">by ' + escapeHtml(book.author) + "</p>" : "") +
            stockNote(book) +
            '<div class="book-actions">' +
            '<button class="btn btn-gold" type="button" data-add="' + escapeHtml(book.id) + '"' +
            (soldOut ? " disabled" : "") + ">" + (soldOut ? "Sold out" : "Add to cart") + "</button>" +
            '<button class="btn btn-outline" type="button" data-borrow="' + escapeHtml(book.id) + '">Borrow</button>' +
            "</div>" +
            summaryLink +
            "</div>" +
            "</article>"
        );
    }

    /* ---------- Home page ---------- */

    function initHomePage() {
        var featuredGrid = $("#featured-grid");

        if (featuredGrid) {
            var featured = featuredIds
                .map(findBook)
                .filter(Boolean);

            featuredGrid.innerHTML = featured.map(bookCard).join("");
        }

        var miniList = $("#home-summaries");
        if (miniList) {
            var picks = [
                findSummaryByTitle("The Midnight Library"),
                findSummaryByTitle("The Seven Year Slip"),
                findSummaryByTitle("Clean Code")
            ].filter(Boolean);

            miniList.innerHTML = picks.map(function (summary) {
                var book = findBook(summary.bookId) || findBookByTitle(summary.title);
                var link = "summaries.html?q=" + encodeURIComponent(summary.title);

                return (
                    '<a class="mini-summary" href="' + link + '">' +
                    '<img src="' + escapeHtml(summary.image) + '" alt="Cover of ' + escapeHtml(summary.title) + '" loading="lazy">' +
                    "<div>" +
                    "<span>" + escapeHtml(summary.genre) + "</span>" +
                    "<h3>" + escapeHtml(summary.title) + "</h3>" +
                    "<p>" + escapeHtml(summary.summary) + "</p>" +
                    "</div>" +
                    "</a>"
                );
            }).join("");
        }

        var counts = BOOKS.reduce(function (totals, book) {
            totals[book.genreKey] = (totals[book.genreKey] || 0) + 1;
            return totals;
        }, {});

        $$("[data-genre-count]").forEach(function (element) {
            var key = element.getAttribute("data-genre-count");
            var count = counts[key] || 0;
            element.textContent = count + (count === 1 ? " book" : " books");
        });
    }

    /* ---------- Book catalog page ---------- */

    function initBooksPage() {
        var grid = $("#book-grid");
        if (!grid) return;

        var searchInput = $("#book-search");
        var genreSelect = $("#genre-filter");
        var sortSelect = $("#sort-filter");
        var clearButton = $("#clear-filters");
        var countElement = $("#catalog-count");
        var activeFilter = $("#active-filter");
        var emptyState = $("#books-empty");

        var params = new URLSearchParams(window.location.search);
        var state = {
            query: params.get("q") || "",
            genre: params.get("genre") || "all",
            sort: params.get("sort") || "featured"
        };

        var validGenres = ["all", "fantasy", "romance", "crime", "selfImprovement", "philosophy", "history", "programming"];
        if (validGenres.indexOf(state.genre) === -1) {
            state.genre = "all";
        }

        var validSorts = ["featured", "title", "price-low", "price-high"];
        if (validSorts.indexOf(state.sort) === -1) {
            state.sort = "featured";
        }

        searchInput.value = state.query;
        genreSelect.value = state.genre;
        sortSelect.value = state.sort;

        function syncUrl() {
            var next = new URLSearchParams();
            if (state.query) next.set("q", state.query);
            if (state.genre !== "all") next.set("genre", state.genre);
            if (state.sort !== "featured") next.set("sort", state.sort);

            var query = next.toString();
            var nextUrl = window.location.pathname + (query ? "?" + query : "");

            try {
                window.history.replaceState(null, "", nextUrl);
            } catch (error) {
                // Some browsers block history changes for local files.
            }
        }

        function sortedBooks(list) {
            var rank = {};
            curatedIds.forEach(function (id, index) {
                rank[id] = index;
            });

            return list.slice().sort(function (a, b) {
                if (state.sort === "title") {
                    return a.title.localeCompare(b.title);
                }
                if (state.sort === "price-low") {
                    return a.price - b.price || a.title.localeCompare(b.title);
                }
                if (state.sort === "price-high") {
                    return b.price - a.price || a.title.localeCompare(b.title);
                }

                var aRank = rank[a.id] === undefined ? 999 : rank[a.id];
                var bRank = rank[b.id] === undefined ? 999 : rank[b.id];
                return aRank - bRank || a.title.localeCompare(b.title);
            });
        }

        function render() {
            var search = normalizeText(state.query);
            var list = BOOKS.filter(function (book) {
                var matchesGenre = state.genre === "all" || book.genreKey === state.genre;
                var haystack = normalizeText(
                    book.title + " " + (book.author || "") + " " + book.genre
                );
                var matchesSearch = !search || haystack.indexOf(search) !== -1;
                return matchesGenre && matchesSearch;
            });

            list = sortedBooks(list);
            grid.innerHTML = list.map(bookCard).join("");
            grid.hidden = list.length === 0;
            emptyState.hidden = list.length !== 0;

            countElement.innerHTML =
                "Showing <strong>" + list.length + "</strong> of " + BOOKS.length + " books";

            var labels = [];
            if (state.query) labels.push('Search: “' + state.query + '”');
            if (state.genre !== "all") {
                var genreOption = genreSelect.options[genreSelect.selectedIndex];
                labels.push(genreOption ? genreOption.textContent : state.genre);
            }
            activeFilter.textContent = labels.join(" · ");

            syncUrl();
        }

        searchInput.addEventListener("input", function () {
            state.query = searchInput.value;
            render();
        });

        genreSelect.addEventListener("change", function () {
            state.genre = genreSelect.value;
            render();
        });

        sortSelect.addEventListener("change", function () {
            state.sort = sortSelect.value;
            render();
        });

        clearButton.addEventListener("click", function () {
            state.query = "";
            state.genre = "all";
            state.sort = "featured";
            searchInput.value = "";
            genreSelect.value = "all";
            sortSelect.value = "featured";
            render();
            searchInput.focus();
        });

        document.addEventListener("inventory:changed", render);
        render();
    }

    /* ---------- Summaries page ---------- */

    function initSummariesPage() {
        var listElement = $("#summary-list");
        if (!listElement) return;

        var searchInput = $("#summary-search");
        var genreSelect = $("#summary-genre");
        var sortSelect = $("#summary-sort");
        var clearButton = $("#clear-summary-filters");
        var countElement = $("#summary-count");
        var activeFilter = $("#summary-active-filter");
        var emptyState = $("#summaries-empty");

        var params = new URLSearchParams(window.location.search);
        var state = {
            query: params.get("q") || "",
            genre: params.get("genre") || "all",
            sort: params.get("sort") || "featured"
        };

        searchInput.value = state.query;
        if (genreSelect.querySelector('option[value="' + state.genre.replace(/"/g, '\\"') + '"]')) {
            genreSelect.value = state.genre;
        } else {
            state.genre = "all";
        }
        sortSelect.value = state.sort;
        if (sortSelect.value !== state.sort) {
            state.sort = "featured";
            sortSelect.value = "featured";
        }

        function syncUrl() {
            var next = new URLSearchParams();
            if (state.query) next.set("q", state.query);
            if (state.genre !== "all") next.set("genre", state.genre);
            if (state.sort !== "featured") next.set("sort", state.sort);

            var query = next.toString();
            var nextUrl = window.location.pathname + (query ? "?" + query : "");
            try {
                window.history.replaceState(null, "", nextUrl);
            } catch (error) {
                // Local file previews do not always allow this.
            }
        }

        function summaryCard(summary) {
            var book = findBook(summary.bookId) || findBookByTitle(summary.title);
            var genreClass = book
                ? genreClassFromKey(book.genreKey)
                : genreClassFromLabel(summary.genre);
            var catalogLink = "books.html?q=" + encodeURIComponent(summary.title);

            var actions = "";
            if (book) {
                var soldOut = stockFor(book) <= 0;
                actions =
                    '<a class="btn btn-outline" href="' + catalogLink + '">Find in catalog</a>' +
                    '<button class="btn btn-gold" type="button" data-add="' + escapeHtml(book.id) + '"' +
                    (soldOut ? " disabled" : "") + ">" + (soldOut ? "Sold out" : "Add to cart") + "</button>" +
                    '<button class="btn btn-outline" type="button" data-borrow="' + escapeHtml(book.id) + '">Borrow</button>';
            } else {
                actions = '<a class="btn btn-outline" href="' + catalogLink + '">Find in catalog</a>';
            }

            return (
                '<article class="summary-card">' +
                '<div class="summary-cover">' +
                '<img src="' + escapeHtml(summary.image) + '" alt="Cover of ' + escapeHtml(summary.title) + '" loading="lazy">' +
                "</div>" +
                '<div class="summary-body">' +
                '<div class="book-meta">' +
                '<span class="genre-chip genre-' + genreClass + '">' + escapeHtml(summary.genre) + "</span>" +
                (book ? '<span class="book-price">' + formatPrice(book.price) + "</span>" : "") +
                "</div>" +
                "<h2>" + escapeHtml(summary.title) + "</h2>" +
                (summary.author ? '<p class="summary-author">by ' + escapeHtml(summary.author) + "</p>" : "") +
                '<p class="summary-text">' + escapeHtml(summary.summary) + "</p>" +
                '<div class="summary-actions">' + actions + "</div>" +
                "</div>" +
                "</article>"
            );
        }

        function render() {
            var search = normalizeText(state.query);
            var list = SUMMARIES.filter(function (summary) {
                var matchesGenre = state.genre === "all" || summary.genre === state.genre;
                var haystack = normalizeText(
                    summary.title + " " + (summary.author || "") + " " + summary.genre + " " + summary.summary
                );
                var matchesSearch = !search || haystack.indexOf(search) !== -1;
                return matchesGenre && matchesSearch;
            });

            if (state.sort === "title") {
                list = list.slice().sort(function (a, b) {
                    return a.title.localeCompare(b.title);
                });
            }

            listElement.innerHTML = list.map(summaryCard).join("");
            listElement.hidden = list.length === 0;
            emptyState.hidden = list.length !== 0;

            countElement.innerHTML =
                "Showing <strong>" + list.length + "</strong> of " + SUMMARIES.length + " summaries";

            var labels = [];
            if (state.query) labels.push('Search: “' + state.query + '”');
            if (state.genre !== "all") labels.push(state.genre);
            activeFilter.textContent = labels.join(" · ");

            syncUrl();
        }

        searchInput.addEventListener("input", function () {
            state.query = searchInput.value;
            render();
        });

        genreSelect.addEventListener("change", function () {
            state.genre = genreSelect.value;
            render();
        });

        sortSelect.addEventListener("change", function () {
            state.sort = sortSelect.value;
            render();
        });

        clearButton.addEventListener("click", function () {
            state.query = "";
            state.genre = "all";
            state.sort = "featured";
            searchInput.value = "";
            genreSelect.value = "all";
            sortSelect.value = "featured";
            render();
            searchInput.focus();
        });

        document.addEventListener("inventory:changed", render);
        render();
    }

    /* ---------- Cart page ---------- */

    function initCartPage() {
        var itemsElement = $("#cart-items");
        if (!itemsElement) return;

        var emptyCart = $("#cart-empty");
        var borrowElement = $("#borrow-list");
        var emptyBorrow = $("#borrow-empty");
        var clearCartButton = $("#clear-cart");
        var checkoutButton = $("#checkout-btn");
        var subtotalElement = $("#order-subtotal");
        var shippingElement = $("#order-shipping");
        var totalElement = $("#order-total");
        var shippingNote = $("#shipping-note");
        var shippingFill = $("#shipping-meter-fill");

        function cartItemMarkup(entry) {
            var book = findBook(entry.id);
            if (!book) return "";
            var genreClass = genreClassFromKey(book.genreKey);
            var lineTotal = Number(book.price) * Number(entry.qty);
            var stock = stockFor(book);
            var atLimit = Number(entry.qty) >= stock;

            return (
                '<article class="cart-item">' +
                '<div class="cart-cover">' +
                '<img src="' + escapeHtml(book.image) + '" alt="Cover of ' + escapeHtml(book.title) + '" loading="lazy">' +
                "</div>" +
                '<div class="cart-info">' +
                '<span class="genre-chip genre-' + genreClass + '">' + escapeHtml(book.genre) + "</span>" +
                "<h3>" + escapeHtml(book.title) + "</h3>" +
                '<p class="cart-unit">' + formatPrice(book.price) + " each</p>" +
                '<p class="cart-stock' + (stock <= LOW_STOCK_AT ? " is-low" : "") + '">' +
                (stock <= 0 ? "Out of stock" : stock + " in stock") +
                "</p>" +
                '<button class="cart-remove" type="button" data-remove="' + escapeHtml(book.id) + '">Remove</button>' +
                "</div>" +
                '<div class="cart-item-side">' +
                '<div class="qty-control" aria-label="Quantity for ' + escapeHtml(book.title) + '">' +
                '<button type="button" data-qty-btn="-1" data-id="' + escapeHtml(book.id) + '" aria-label="Decrease quantity">−</button>' +
                "<span>" + Number(entry.qty) + "</span>" +
                '<button type="button" data-qty-btn="1" data-id="' + escapeHtml(book.id) + '" aria-label="Increase quantity"' +
                (atLimit ? " disabled" : "") + ">+</button>" +
                "</div>" +
                '<strong class="cart-line-total">' + formatPrice(lineTotal) + "</strong>" +
                "</div>" +
                "</article>"
            );
        }

        function borrowItemMarkup(entry) {
            var book = findBook(entry.id);
            if (!book) return "";

            var borrowedAt = new Date(entry.borrowedAt);
            if (isNaN(borrowedAt.getTime())) {
                borrowedAt = new Date();
            }
            var dueAt = new Date(borrowedAt.getTime() + LOAN_DAYS * 24 * 60 * 60 * 1000);

            return (
                '<article class="borrow-item">' +
                '<img src="' + escapeHtml(book.image) + '" alt="Cover of ' + escapeHtml(book.title) + '" loading="lazy">' +
                "<div>" +
                "<h3>" + escapeHtml(book.title) + "</h3>" +
                "<p>Due " + escapeHtml(formatDate(dueAt)) + "</p>" +
                "</div>" +
                '<button class="return-btn" type="button" data-return="' + escapeHtml(book.id) + '">Return</button>' +
                "</article>"
            );
        }

        function renderCart() {
            var cart = getCart();
            var borrowed = getBorrowed();

            if (cart.length === 0) {
                itemsElement.innerHTML = "";
                itemsElement.hidden = true;
                emptyCart.hidden = false;
            } else {
                itemsElement.hidden = false;
                emptyCart.hidden = true;
                itemsElement.innerHTML = cart.map(cartItemMarkup).join("");
            }

            if (borrowed.length === 0) {
                borrowElement.innerHTML = "";
                borrowElement.hidden = true;
                emptyBorrow.hidden = false;
            } else {
                borrowElement.hidden = false;
                emptyBorrow.hidden = true;
                borrowElement.innerHTML = borrowed.map(borrowItemMarkup).join("");
            }

            var subtotal = cart.reduce(function (total, entry) {
                var book = findBook(entry.id);
                return total + (book ? Number(book.price) * Number(entry.qty) : 0);
            }, 0);

            var shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING_FEE;
            var total = subtotal + shipping;
            var progress = Math.min(100, (subtotal / FREE_SHIPPING_AT) * 100);

            subtotalElement.textContent = formatPrice(subtotal);
            if (subtotal === 0) {
                shippingElement.textContent = formatPrice(0);
            } else {
                shippingElement.textContent = shipping === 0 ? "Free" : formatPrice(shipping);
            }
            totalElement.textContent = formatPrice(total);
            shippingFill.style.width = progress + "%";

            if (subtotal === 0) {
                shippingNote.textContent = "Add " + formatPrice(FREE_SHIPPING_AT) + " more for free shipping.";
            } else if (subtotal >= FREE_SHIPPING_AT) {
                shippingNote.textContent = "Free shipping unlocked. A very good reason to add one more book.";
            } else {
                shippingNote.textContent =
                    "Add " + formatPrice(FREE_SHIPPING_AT - subtotal) + " more for free shipping.";
            }

            checkoutButton.disabled = cart.length === 0;
            clearCartButton.disabled = cart.length === 0;
        }

        clearCartButton.addEventListener("click", function () {
            if (getCart().length === 0) return;
            if (window.confirm("Clear every book from your cart?")) {
                clearCart();
                renderCart();
            }
        });

        checkoutButton.addEventListener("click", function () {
            if (getCart().length === 0) return;

            checkoutButton.disabled = true;
            var order = placeOrder();

            if (!order) {
                renderCart();
                return;
            }

            window.location.href = "orders.html?placed=" + encodeURIComponent(order.number);
        });

        document.addEventListener("shelf:changed", renderCart);
        document.addEventListener("inventory:changed", renderCart);
        renderCart();
    }

    /* ---------- My orders page ---------- */

    function orderRecordMarkup(order, isNew) {
        var placedAt = new Date(order.placedAt);
        var dateText = isNaN(placedAt.getTime()) ? "Just now" : formatDate(placedAt);
        var status = order.status === "fulfilled" ? "fulfilled" : "pending";

        var items = order.items.map(function (item) {
            var book = findBook(item.id);
            var image = item.image || (book ? book.image : "");
            var lineTotal = Number(item.price) * Number(item.qty);

            return (
                '<div class="record-item">' +
                (image
                    ? '<img src="' + escapeHtml(image) + '" alt="Cover of ' + escapeHtml(item.title) + '" loading="lazy">'
                    : '<span class="record-thumb" aria-hidden="true"></span>') +
                "<div>" +
                "<h3>" + escapeHtml(item.title) + "</h3>" +
                "<p>" + formatPrice(item.price) + " × " + Number(item.qty) + "</p>" +
                "</div>" +
                '<span class="record-line">' + formatPrice(lineTotal) + "</span>" +
                "</div>"
            );
        }).join("");

        return (
            '<article class="order-record' + (isNew ? " is-new" : "") + '" data-order-number="' + escapeHtml(order.number) + '">' +
            '<div class="record-head">' +
            "<div>" +
            '<h2 class="record-number">' + escapeHtml(order.number) + "</h2>" +
            '<p class="record-date">' + escapeHtml(dateText) + "</p>" +
            "</div>" +
            '<span class="status-pill status-' + status + '">' + statusLabel(status) + "</span>" +
            "</div>" +
            '<div class="record-items">' + items + "</div>" +
            '<div class="record-foot">' +
            '<div class="record-totals">' +
            "<span>Subtotal <strong>" + formatPrice(order.subtotal) + "</strong></span>" +
            "<span>Shipping <strong>" + (Number(order.shipping) === 0 ? "Free" : formatPrice(order.shipping)) + "</strong></span>" +
            "<span>Total <strong>" + formatPrice(order.total) + "</strong></span>" +
            "</div>" +
            '<div class="record-actions">' +
            '<button class="btn btn-gold btn-sm" type="button" data-reorder="' + escapeHtml(order.number) + '">Reorder</button>' +
            "</div>" +
            "</div>" +
            "</article>"
        );
    }

    function initOrdersPage() {
        var list = $("#orders-list");
        if (!list) return;

        var emptyState = $("#orders-empty");
        var successBanner = $("#order-success");
        var params = new URLSearchParams(window.location.search);
        var placedNumber = params.get("placed");

        function render() {
            var orders = getOrders().slice().sort(function (a, b) {
                return new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime();
            });

            if (orders.length === 0) {
                list.innerHTML = "";
                list.hidden = true;
                if (emptyState) emptyState.hidden = false;
            } else {
                list.hidden = false;
                if (emptyState) emptyState.hidden = true;
                list.innerHTML = orders.map(function (order) {
                    return orderRecordMarkup(order, order.number === placedNumber);
                }).join("");
            }

            if (successBanner) {
                var placedOrder = placedNumber
                    ? orders.find(function (order) {
                        return order.number === placedNumber;
                    })
                    : null;

                if (placedOrder) {
                    successBanner.hidden = false;
                    successBanner.innerHTML =
                        '<span class="placed-mark" aria-hidden="true"><span class="mark-check"></span></span>' +
                        "<div>" +
                        "<strong>Order placed. Thank you!</strong>" +
                        "<p>Your order number is <b>" + escapeHtml(placedOrder.number) + "</b>. " +
                        "It is saved below so you can check it any time.</p>" +
                        "</div>";
                } else {
                    successBanner.hidden = true;
                    successBanner.innerHTML = "";
                }
            }
        }

        document.addEventListener("orders:changed", render);
        document.addEventListener("inventory:changed", render);
        render();
    }

    /* ---------- Books and sales management page ---------- */

    function initManagementPage() {
        var list = $("#inventory-list");
        if (!list) return;

        var salesBody = $("#sales-body");
        var salesEmpty = $("#sales-empty");
        var inventoryEmpty = $("#inventory-empty");
        var searchInput = $("#inventory-search");
        var filterSelect = $("#inventory-filter");
        var countElement = $("#inventory-count");
        var state = { query: "", filter: "all" };

        function setText(selector, text) {
            var element = $(selector);
            if (element) element.textContent = text;
        }

        function renderStats() {
            var orders = getOrders();
            var inventory = getInventory();
            var revenue = orders.reduce(function (total, order) {
                return total + (Number(order.total) || 0);
            }, 0);
            var sold = orders.reduce(function (total, order) {
                return total + orderItemCount(order);
            }, 0);
            var low = BOOKS.filter(function (book) {
                return inventory[book.id].stock <= LOW_STOCK_AT;
            }).length;

            setText("#stat-revenue", formatPrice(revenue));
            setText("#stat-orders", String(orders.length));
            setText("#stat-sold", String(sold));
            setText("#stat-low", String(low));

            var lowCard = $("#stat-low-card");
            if (lowCard) lowCard.classList.toggle("is-alert", low > 0);
        }

        function salesRow(order) {
            var status = order.status === "fulfilled" ? "fulfilled" : "pending";
            var placedAt = new Date(order.placedAt);
            var dateText = isNaN(placedAt.getTime()) ? "—" : formatDate(placedAt);

            return (
                "<tr>" +
                '<td class="order-ref">' + escapeHtml(order.number) + "</td>" +
                "<td>" + escapeHtml(dateText) + "</td>" +
                "<td>" + orderItemCount(order) + "</td>" +
                '<td class="order-total">' + formatPrice(order.total) + "</td>" +
                '<td><span class="status-pill status-' + status + '">' + statusLabel(status) + "</span></td>" +
                "<td>" +
                (status === "fulfilled"
                    ? '<button class="fulfill-btn" type="button" disabled>Fulfilled</button>'
                    : '<button class="fulfill-btn" type="button" data-fulfill="' + escapeHtml(order.number) + '">Mark fulfilled</button>') +
                "</td>" +
                "</tr>"
            );
        }

        function renderSales() {
            if (!salesBody) return;
            var orders = getOrders().slice().sort(function (a, b) {
                return new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime();
            });

            salesBody.innerHTML = orders.map(salesRow).join("");
            if (salesEmpty) salesEmpty.hidden = orders.length !== 0;
        }

        function inventoryRow(book, inventory) {
            var values = inventory[book.id];
            var title = escapeHtml(book.title);
            var stockClass = values.stock <= LOW_STOCK_AT ? ' class="low-stock"' : "";

            return (
                '<div class="inventory-row" data-book-id="' + escapeHtml(book.id) + '">' +
                '<div class="inventory-cover">' +
                '<img src="' + escapeHtml(book.image) + '" alt="Cover of ' + title + '" loading="lazy">' +
                "</div>" +
                '<div class="inventory-title">' +
                "<h3>" + title + "</h3>" +
                "<p>" + escapeHtml(book.genre) + ' · <span' + stockClass + ">" + values.stock + " in stock</span></p>" +
                "</div>" +
                '<div class="inventory-field inventory-price">' +
                "<label>Price</label>" +
                '<input type="number" min="0" max="9999" step="0.01" value="' + values.price.toFixed(2) +
                '" data-price-input aria-label="Price for ' + title + '">' +
                "</div>" +
                '<div class="inventory-field inventory-stock">' +
                "<label>Stock</label>" +
                '<input type="number" min="0" max="9999" step="1" value="' + values.stock +
                '" data-stock-input aria-label="Stock for ' + title + '">' +
                "</div>" +
                '<button class="inventory-save" type="button" data-save-inventory="' + escapeHtml(book.id) + '">Save</button>' +
                "</div>"
            );
        }

        function renderInventory() {
            var inventory = getInventory();
            var search = normalizeText(state.query);

            var books = BOOKS.filter(function (book) {
                var values = inventory[book.id];
                var haystack = normalizeText(book.title + " " + (book.author || "") + " " + book.genre);
                if (search && haystack.indexOf(search) === -1) return false;
                if (state.filter === "low" && values.stock > LOW_STOCK_AT) return false;
                if (state.filter === "out" && values.stock > 0) return false;
                return true;
            }).sort(function (a, b) {
                return a.title.localeCompare(b.title);
            });

            list.innerHTML = books.map(function (book) {
                return inventoryRow(book, inventory);
            }).join("");

            list.hidden = books.length === 0;
            if (inventoryEmpty) inventoryEmpty.hidden = books.length !== 0;
            if (countElement) {
                countElement.textContent = "Showing " + books.length + " of " + BOOKS.length + " books";
            }
        }

        function renderAll() {
            renderStats();
            renderSales();
            renderInventory();
        }

        searchInput.addEventListener("input", function () {
            state.query = searchInput.value;
            renderInventory();
        });

        filterSelect.addEventListener("change", function () {
            state.filter = filterSelect.value;
            renderInventory();
        });

        list.addEventListener("keydown", function (event) {
            if (event.key !== "Enter") return;
            if (!event.target.matches("[data-price-input], [data-stock-input]")) return;

            event.preventDefault();
            var button = event.target.closest(".inventory-row").querySelector("[data-save-inventory]");
            if (button) button.click();
        });

        document.addEventListener("orders:changed", renderAll);
        document.addEventListener("inventory:changed", renderAll);
        renderAll();
    }

    /* ---------- Newsletter and footer year ---------- */

    function initNewsletter() {
        var form = $("#newsletter-form");
        if (!form) return;

        form.addEventListener("submit", function (event) {
            event.preventDefault();
            var email = form.querySelector('input[type="email"]');

            if (!email || !email.value.trim()) {
                showToast("Email needed", "Add an email address before joining the list.", "error");
                return;
            }

            showToast(
                "You're on the list",
                "This is a demo form, so no email was actually saved or sent."
            );
            form.reset();
        });
    }

    function initYear() {
        var year = new Date().getFullYear();
        $$("[data-year]").forEach(function (element) {
            element.textContent = year;
        });
    }

    /* ---------- Global click actions ---------- */

    function initGlobalActions() {
        document.addEventListener("click", function (event) {
            var target = event.target;

            var addButton = target.closest("[data-add]");
            if (addButton) {
                event.preventDefault();
                addToCart(addButton.getAttribute("data-add"));
                return;
            }

            var borrowButton = target.closest("[data-borrow]");
            if (borrowButton) {
                event.preventDefault();
                borrowBook(borrowButton.getAttribute("data-borrow"));
                return;
            }

            var quantityButton = target.closest("[data-qty-btn]");
            if (quantityButton) {
                event.preventDefault();
                changeCartQuantity(
                    quantityButton.getAttribute("data-id"),
                    Number(quantityButton.getAttribute("data-qty-btn"))
                );
                return;
            }

            var removeButton = target.closest("[data-remove]");
            if (removeButton) {
                event.preventDefault();
                removeFromCart(removeButton.getAttribute("data-remove"));
                return;
            }

            var returnButton = target.closest("[data-return]");
            if (returnButton) {
                event.preventDefault();
                returnBook(returnButton.getAttribute("data-return"));
                return;
            }

            var reorderButton = target.closest("[data-reorder]");
            if (reorderButton) {
                event.preventDefault();
                reorder(reorderButton.getAttribute("data-reorder"));
                return;
            }

            var fulfillButton = target.closest("[data-fulfill]");
            if (fulfillButton) {
                event.preventDefault();
                fulfillOrder(fulfillButton.getAttribute("data-fulfill"));
                return;
            }

            var saveInventoryButton = target.closest("[data-save-inventory]");
            if (saveInventoryButton) {
                event.preventDefault();
                saveInventoryRow(saveInventoryButton);
                return;
            }

            var resetBooks = target.closest("[data-clear-filters]");
            if (resetBooks) {
                event.preventDefault();
                $("#clear-filters").click();
                return;
            }

            var resetSummaries = target.closest("[data-clear-summaries]");
            if (resetSummaries) {
                event.preventDefault();
                $("#clear-summary-filters").click();
            }
        });

        window.addEventListener("storage", function (event) {
            if (event.key === CART_KEY || event.key === BORROW_KEY) {
                notifyShelfChanged();
            }
            if (event.key === ORDER_KEY) {
                document.dispatchEvent(new CustomEvent("orders:changed"));
            }
            if (event.key === INVENTORY_KEY) {
                applyInventory();
                document.dispatchEvent(new CustomEvent("inventory:changed"));
            }
        });
    }

    /* ---------- Start the page ---------- */

    applyInventory();

    document.addEventListener("DOMContentLoaded", function () {
        updateShelfCount();
        initNavigation();
        initGenreVideos();
        initHomePage();
        initBooksPage();
        initSummariesPage();
        initCartPage();
        initOrdersPage();
        initManagementPage();
        initNewsletter();
        initYear();
        initGlobalActions();
    });
})();
