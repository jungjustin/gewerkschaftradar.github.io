/* app.js */
document.addEventListener('DOMContentLoaded', () => {
    // Splash Screen Logic
    setTimeout(() => {
        const splash = document.getElementById('splash-screen');
        if (splash) {
            splash.classList.add('fade-out');
            setTimeout(() => {
                splash.style.display = 'none';
            }, 500); // Wait for transition to finish
        }
    }, 2000); // 2 seconds delay

    initTheme();

    // Default to 'news' tab
    // Load favorites from storage
    loadFavorites();
    switchTab('news');

    // Detail view close button
    document.querySelector('.close-detail').addEventListener('click', closeDetail);
    document.querySelector('.share-detail').addEventListener('click', shareArticle);
    document.querySelector('.detail-header').addEventListener('click', (e) => {
        if (e.target.closest('.favorite-btn')) {
            const btn = e.target.closest('.favorite-btn');
            // We need theitem object here. Ideally passed or stored.
            // Simplified: we will store currentDetailItem when opening.
            if (currentDetailItem) toggleFavorite(currentDetailItem, btn);
        }
    });

    // Consent Logic
    checkConsent();
    document.getElementById('accept-consent').addEventListener('click', giveConsent);

    // Register Service Worker
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('Service Worker Registered'));
    }

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        // Optionally show a notification or just wait until user goes to settings
        console.log('App can be installed');
    });
});

let deferredPrompt;

async function installApp() {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            deferredPrompt = null;
        }
    }
}

function checkConsent() {
    const consent = localStorage.getItem('consent_given');
    if (!consent) {
        // Show modal with a slight delay for better UX
        setTimeout(() => {
            document.getElementById('consent-modal').classList.add('active');
        }, 500);
    }
}

function giveConsent() {
    localStorage.setItem('consent_given', 'true');
    document.getElementById('consent-modal').classList.remove('active');
}


/* --- Theme Management --- */
/* --- Favorites Management --- */
let favorites = [];
let currentDetailItem = null;

function loadFavorites() {
    const stored = localStorage.getItem('favorites');
    if (stored) {
        favorites = JSON.parse(stored);
    }
}

function saveFavorites() {
    localStorage.setItem('favorites', JSON.stringify(favorites));
}

function isFavorite(item) {
    return favorites.some(fav => fav.link === item.link);
}

function toggleFavorite(item, btnElement) {
    // If we are in favorites tab and remove an item, should we remove it from view immediately?
    // "remove it from view immediately" is better UX for " Favorites" tab.
    // For other tabs, just toggle icon.

    const index = favorites.findIndex(fav => fav.link === item.link);
    if (index === -1) {
        // Add
        favorites.push(item);
        if (btnElement) {
            btnElement.classList.add('active');
            btnElement.querySelector('span').textContent = 'favorite'; // Filled heart
        }
    } else {
        // Remove
        favorites.splice(index, 1);
        if (btnElement) {
            btnElement.classList.remove('active');
            btnElement.querySelector('span').textContent = 'favorite_border'; // Outline heart
        }
    }
    saveFavorites();

    // If we are in favorites tab, re-render
    if (currentTab === 'favorites') {
        renderPage(1); // Re-render current page of favorites
    }
}

function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
}

function setTheme(themeName) {
    document.documentElement.setAttribute('data-theme', themeName);
    localStorage.setItem('theme', themeName);

    // Update toggle button icon
    const toggleBtn = document.querySelector('#theme-toggle span');
    if (toggleBtn) {
        if (themeName === 'dark') {
            toggleBtn.textContent = 'light_mode';
        } else if (themeName === 'light') {
            toggleBtn.textContent = 'dark_mode';
        } else {
            // accessible-light or accessible-dark
            toggleBtn.textContent = 'accessibility';
        }
    }

    // Sync radio buttons
    const radio = document.querySelector(`input[name="theme"][value="${themeName}"]`);
    if (radio) radio.checked = true;
}

document.getElementById('theme-toggle').addEventListener('click', () => {
    const currentTheme = localStorage.getItem('theme') || 'light';
    let newTheme;

    // Cycle: Light -> Dark -> Acc-Light -> Acc-Dark -> Light
    if (currentTheme === 'light') {
        newTheme = 'dark';
    } else if (currentTheme === 'dark') {
        newTheme = 'accessible-light';
    } else if (currentTheme === 'accessible-light') {
        newTheme = 'accessible-dark';
    } else {
        newTheme = 'light';
    }

    setTheme(newTheme);
});


/* --- Tab & Feed Management --- */
const feeds = {
    news: 'https://www.dgb.de/news-rss-feed.xml',
    presse: 'https://www.dgb.de/pressemitteilungen-rss-feed.xml',
    tarif: 'https://www.dgb.de/tarifmeldungen-rss-feed.xml'
};

let currentTab = 'news';
let allItems = []; // Store all fetched items for pagination
const itemsPerPage = 15;
let currentPage = 1;

function switchTab(tabName) {
    currentTab = tabName;
    currentPage = 1;
    allItems = [];

    // Update Nav UI
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-feed') === tabName) {
            item.classList.add('active');
        }
    });

    const contentDiv = document.getElementById('content');
    const paginationDiv = document.getElementById('pagination');

    // Clear previous pagination
    paginationDiv.innerHTML = '';

    if (tabName === 'settings') {
        renderSettings(contentDiv);
    } else if (tabName === 'search') {
        renderSearch(contentDiv);
    } else if (tabName === 'favorites') {
        allItems = favorites;
        // Search in favorites? "allItems" is now favorites.
        // Pagination will work on "allItems".
        renderPage(1);
    } else {
        contentDiv.innerHTML = '<div class="loading-spinner"></div>';
        fetchFeed(feeds[tabName]);
    }
}

function renderSearch(container) {
    container.innerHTML = `
        <div class="search-container">
            <input type="text" id="search-input" class="search-input" placeholder="Suchbegriff eingeben..." onkeypress="handleSearchKeyPress(event)">
            <button class="search-btn" onclick="executeSearch()">
                <span class="material-icons-round">search</span>
            </button>
        </div>
        <div id="search-results"></div>
    `;
    document.getElementById('search-input').focus();
}

function handleSearchKeyPress(event) {
    if (event.key === 'Enter') {
        executeSearch();
    }
}

async function executeSearch() {
    const query = document.getElementById('search-input').value.trim().toLowerCase();
    const resultsDiv = document.getElementById('search-results');

    if (!query) return;

    resultsDiv.innerHTML = '<div class="loading-spinner"></div>';

    // Fetch all feeds
    allItems = [];
    const feedUrls = Object.values(feeds);

    try {
        const promises = feedUrls.map(url => fetchFeedItemsOnly(url));
        const results = await Promise.all(promises);

        // Flatten array
        const allFeedItems = results.flat();

        // Filter
        allItems = allFeedItems.filter(item => {
            return (item.title && item.title.toLowerCase().includes(query)) ||
                (item.summary && item.summary.toLowerCase().includes(query)) ||
                (item.contentEncoded && item.contentEncoded.toLowerCase().includes(query));
        });

        // Sort by date (newest first)
        allItems.sort((a, b) => {
            // Need raw date for sorting, pubDate is formatted string
            // We'll trust that fetchFeedItemsOnly returns objects with a raw Date object too, or parse it
            // Let's modify fetch/parse to include rawDate
            return b.rawDate - a.rawDate;
        });

        // Use existing pagination logic but target the resultsDiv? 
        // Actually, renderPage clears 'content' div. 
        // We want to keep the search bar.
        // So let's override how renderPage works OR just put the list in resultsDiv.
        // To keep pagination working simply, let's just use the main content area strategy 
        // but we need to re-inject the search bar every time or separate them.

        // Better approach:
        // switchTab('search') -> renders search bar + empty results container.
        // executeSearch -> fetches, filters, sets allItems.
        // Then calls renderPage(1). 
        // BUT renderPage wipes contentDiv.
        // Let's modify renderPage to check if we are in 'search' mode and preserve search bar?
        // Or cleaner: renderPage just renders to a specific container?
        // Let's adjust renderPage to be smarter or just re-render search bar.

        // Simple fix: Modify renderPage to handle 'search' tab differently 
        // or just let renderPage overwrite everything and I lose the search bar?
        // If I lose the search bar, user can't search again easily.
        // I should probably inject the search bar into the list header or something.

        // Let's create a specific renderSearchResults function or modify renderPage.
        // For simplicity implies creating a 'renderSearchPage' that calls renderPage logic but targets the specific div?
        // Pagination controls are outside contentDiv, so that's fine.

        // Wait, renderPage clears contentDiv.
        // contentDiv.innerHTML = ''; contentDiv.appendChild(list);

        // If I want to keep the search bar, I should put the search bar OUTSIDE contentDiv ?
        // No, contentDiv is the main area.

        // Let's update renderPage to prepend search bar if tab is search.
        renderPage(1);

    } catch (error) {
        console.error("Search failed", error);
        resultsDiv.innerHTML = '<p>Fehler bei der Suche.</p>';
    }
}

async function fetchFeedItemsOnly(url) {
    try {
        const proxyUrl = `proxy.php?url=${encodeURIComponent(url)}`;
        const response = await fetch(proxyUrl);
        if (!response.ok) return [];
        const text = await response.text();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, "text/xml");
        return parseFeedItemsToArray(xmlDoc);
    } catch (e) {
        console.error(e);
        return [];
    }
}

function parseFeedItemsToArray(xmlDoc) {
    const items = Array.from(xmlDoc.querySelectorAll('item'));
    return items.map(item => {
        const title = getTagValue(item, 'title');
        const link = getTagValue(item, 'link');
        const description = getTagValue(item, 'description');
        const contentEncoded = getTagValue(item, 'content:encoded') || getTagValue(item, 'content');
        const rawDate = new Date(getTagValue(item, 'pubDate'));
        const pubDate = rawDate.toLocaleDateString('de-DE', {
            day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        // Image extraction (same logic)
        let imageUrl = '';
        const enclosure = item.querySelector('enclosure');
        if (enclosure && enclosure.getAttribute('type').startsWith('image')) {
            imageUrl = enclosure.getAttribute('url');
        } else {
            const imgMatch = description.match(/src="([^"]+)"/);
            if (imgMatch) imageUrl = imgMatch[1];
        }

        const summary = description.replace(/<[^>]*>/g, '').substring(0, 150) + '...';

        return {
            title, link, description, contentEncoded, pubDate, rawDate, imageUrl, summary
        };
    });
}
async function fetchFeed(url) {
    try {
        const proxyUrl = `proxy.php?url=${encodeURIComponent(url)}`;
        const response = await fetch(proxyUrl);

        if (!response.ok) throw new Error('Network response was not ok');

        const text = await response.text();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, "text/xml");

        parseFeedItems(xmlDoc);
        renderPage(1);
    } catch (error) {
        console.error('Error fetching feed:', error);
        document.getElementById('content').innerHTML = `
            <div style="text-align:center; padding: 20px; color: var(--primary-color);">
                <span class="material-icons-round" style="font-size: 48px;">error_outline</span>
                <p>Fehler beim Laden der Nachrichten.</p>
                <button onclick="switchTab('${currentTab}')" style="margin-top:10px; padding:8px 16px; cursor:pointer;">Erneut versuchen</button>
            </div>
        `;
    }
}

function parseFeedItems(xmlDoc) {
    allItems = parseFeedItemsToArray(xmlDoc);
}

function renderPage(page) {
    currentPage = page;
    const contentDiv = document.getElementById('content');
    const paginationDiv = document.getElementById('pagination');

    if (allItems.length === 0) {
        if (allItems.length === 0) {
            if (currentTab === 'favorites') {
                contentDiv.innerHTML = '<p style="text-align:center; padding:20px;">Noch keine Favoriten gespeichert.</p>';
            } else {
                contentDiv.innerHTML = '<p style="text-align:center; padding:20px;">Keine Nachrichten gefunden.</p>';
            }
            paginationDiv.innerHTML = '';
            return;
        }
    }

    const start = (page - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const itemsToShow = allItems.slice(start, end);

    const list = document.createElement('div');
    list.className = 'feed-list';

    itemsToShow.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'news-card';
        card.style.animationDelay = `${index * 0.05}s`;

        // Add click listener to show detail
        card.addEventListener('click', () => showDetail(item));

        const imageHtml = item.imageUrl ? `<img src="${item.imageUrl}" alt="" class="card-image" loading="lazy">` : '';

        // Construct innerHTML
        const cardInner = document.createElement('div');
        cardInner.innerHTML = `
            ${imageHtml}
            <div class="card-content">
                <span class="card-date">${item.pubDate}</span>
                <h3 class="card-title">${item.title}</h3>
                <p class="card-summary">${item.summary}</p>
                <span class="card-link">Weiterlesen &rarr;</span>
            </div>
        `;

        const favBtn = document.createElement('button');
        favBtn.className = `favorite-btn ${isFavorite(item) ? 'active' : ''}`;
        favBtn.innerHTML = `<span class="material-icons-round">${isFavorite(item) ? 'favorite' : 'favorite_border'}</span>`;
        favBtn.onclick = (e) => {
            e.stopPropagation();
            toggleFavorite(item, favBtn);
        };

        card.appendChild(cardInner);
        card.appendChild(favBtn);

        list.appendChild(card);
    });


    contentDiv.innerHTML = '';

    if (currentTab === 'search') {
        const searchContainer = document.createElement('div');
        searchContainer.className = 'search-container';
        searchContainer.innerHTML = `
            <input type="text" id="search-input" class="search-input" placeholder="Suchbegriff eingeben..." onkeypress="handleSearchKeyPress(event)">
            <button class="search-btn" onclick="executeSearch()">
                <span class="material-icons-round">search</span>
            </button>
        `;
        // Restore value if possible, or just leave empty?
        // Better to restore value if we have a global 'lastQuery' or similar?
        // Or just don't clear contentDiv completely?
        // Let's keep it simple: just re-render.
        contentDiv.appendChild(searchContainer);

        // Highlight search term in results? (Optional)
    }

    contentDiv.appendChild(list);

    // Render Pagination Controls
    renderPaginationControls();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderPaginationControls() {
    const paginationDiv = document.getElementById('pagination');
    const totalPages = Math.ceil(allItems.length / itemsPerPage);

    if (totalPages <= 1) {
        paginationDiv.innerHTML = '';
        return;
    }

    let html = '';

    // Simple pagination logic: show all or localized range if too many?
    // User asked for "1,2,3 etc". Let's show max 5 buttons + prev/next

    if (currentPage > 1) {
        html += `<button class="page-btn" onclick="renderPage(${currentPage - 1})">&larr;</button>`;
    }

    // Range logic
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);

    if (endPage - startPage < 4) {
        startPage = Math.max(1, endPage - 4);
    }

    for (let i = startPage; i <= endPage; i++) {
        html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" onclick="renderPage(${i})">${i}</button>`;
    }

    if (currentPage < totalPages) {
        html += `<button class="page-btn" onclick="renderPage(${currentPage + 1})">&rarr;</button>`;
    }

    paginationDiv.innerHTML = html;
}


/* --- Detail View --- */
function showDetail(item) {
    currentDetailItem = item;
    const detailView = document.getElementById('detail-view');
    const content = detailView.querySelector('.detail-content');

    // Inject favorite button into header actions if not exists
    const actionsContainer = detailView.querySelector('.detail-actions');
    let favBtn = actionsContainer.querySelector('.favorite-btn');

    if (!favBtn) {
        favBtn = document.createElement('button');
        favBtn.className = 'favorite-btn icon-button';
        // Prepend to actions container (so it appears before Share)
        actionsContainer.prepend(favBtn);
    }

    // Update State
    const isFav = isFavorite(item);
    favBtn.className = `favorite-btn icon-button ${isFav ? 'active' : ''}`;
    favBtn.innerHTML = `<span class="material-icons-round">${isFav ? 'favorite' : 'favorite_border'}</span>`;

    // Prefer content:encoded, fallback to description
    let bodyContent = item.contentEncoded || item.description;

    // Fix relative links or basic cleanup if needed
    // (DGB feeds are usually clean HTML)

    const imageHtml = item.imageUrl ? `<img src="${item.imageUrl}" alt="" class="detail-image">` : '';

    content.innerHTML = `
        ${imageHtml}
        <h2 class="detail-title">${item.title}</h2>
        <div class="detail-meta">
            <span>${item.pubDate}</span>
        </div>
        <div class="detail-body">
            ${bodyContent}
        </div>
        <a href="${item.link}" target="_blank" class="read-more-external">Auf Webseite öffnen &rarr;</a>
    `;

    detailView.classList.add('active');
    document.body.style.overflow = 'hidden'; // Prevent background scrolling
}

function closeDetail() {
    const detailView = document.getElementById('detail-view');
    detailView.classList.remove('active');
    document.body.style.overflow = '';
}

function shareArticle() {
    // Simple Web Share API if available
    if (navigator.share) {
        const title = document.querySelector('.detail-title').textContent;
        const url = document.querySelector('.read-more-external').href;
        navigator.share({
            title: title,
            url: url
        }).catch(err => console.log('Share failed', err));
    } else {
        alert('Teilen wird auf diesem Gerät nicht unterstützt.');
    }
}


/* --- Helpers --- */
function getTagValue(node, tagName) {
    // Handle namespaces like content:encoded
    if (tagName.includes(':')) {
        const [prefix, localName] = tagName.split(':');
        const el = node.getElementsByTagNameNS('*', localName)[0] || node.getElementsByTagName(tagName)[0];
        return el ? el.textContent : '';
    }
    const el = node.querySelector(tagName);
    return el ? el.textContent : '';
}

function renderSettings(container) {
    const template = document.getElementById('settings-template');
    const clone = template.content.cloneNode(true);
    container.innerHTML = '';
    container.appendChild(clone);

    const currentTheme = localStorage.getItem('theme') || 'light';
    const radio = container.querySelector(`input[name="theme"][value="${currentTheme}"]`);
    if (radio) radio.checked = true;

    // Handle Install Button visibility in Settings
    const installBtn = container.querySelector('#install-btn');

    if (installBtn) {
        // Check if already installed
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches;

        if (isStandalone) {
            installBtn.textContent = 'Bereits installiert';
            installBtn.disabled = true;
            installBtn.style.display = 'block';
            installBtn.style.opacity = '0.6';
        } else if (deferredPrompt) {
            installBtn.style.display = 'block';
            installBtn.disabled = false;
            installBtn.textContent = 'App installieren';
            installBtn.addEventListener('click', () => {
                installApp();
            });
        } else {
            // Not installable yet (or browser doesn't support it / requires HTTPS)
            installBtn.style.display = 'block';
            installBtn.disabled = true;
            installBtn.textContent = 'Installation nicht verfügbar';
            installBtn.style.opacity = '0.6';
            installBtn.title = 'App muss über HTTPS laufen oder ist bereits installiert';
        }
    }
}
