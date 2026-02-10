/* app.js */
document.addEventListener('DOMContentLoaded', () => {
    initTheme();

    // Default to 'news' tab
    switchTab('news');

    // Detail view close button
    document.querySelector('.close-detail').addEventListener('click', closeDetail);
    document.querySelector('.share-detail').addEventListener('click', shareArticle);

    // Consent Logic
    checkConsent();
    document.getElementById('accept-consent').addEventListener('click', giveConsent);
});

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
            toggleBtn.textContent = 'accessibility';
        }
    }

    // Sync radio buttons
    const radio = document.querySelector(`input[name="theme"][value="${themeName}"]`);
    if (radio) radio.checked = true;
}

document.getElementById('theme-toggle').addEventListener('click', () => {
    const currentTheme = localStorage.getItem('theme') || 'light';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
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
    } else {
        contentDiv.innerHTML = '<div class="loading-spinner"></div>';
        fetchFeed(feeds[tabName]);
    }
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
    const items = Array.from(xmlDoc.querySelectorAll('item'));
    allItems = items.map(item => {
        const title = getTagValue(item, 'title');
        const link = getTagValue(item, 'link');
        const description = getTagValue(item, 'description'); // Often contains HTML
        const contentEncoded = getTagValue(item, 'content:encoded') || getTagValue(item, 'content');
        const pubDate = new Date(getTagValue(item, 'pubDate')).toLocaleDateString('de-DE', {
            day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        // Image extraction
        let imageUrl = '';
        const enclosure = item.querySelector('enclosure');
        if (enclosure && enclosure.getAttribute('type').startsWith('image')) {
            imageUrl = enclosure.getAttribute('url');
        } else {
            const imgMatch = description.match(/src="([^"]+)"/);
            if (imgMatch) imageUrl = imgMatch[1];
        }

        // Clean summary
        const summary = description.replace(/<[^>]*>/g, '').substring(0, 150) + '...';

        return {
            title, link, description, contentEncoded, pubDate, imageUrl, summary
        };
    });
}

function renderPage(page) {
    currentPage = page;
    const contentDiv = document.getElementById('content');
    const paginationDiv = document.getElementById('pagination');

    if (allItems.length === 0) {
        contentDiv.innerHTML = '<p style="text-align:center; padding:20px;">Keine Nachrichten gefunden.</p>';
        paginationDiv.innerHTML = '';
        return;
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

        card.innerHTML = `
            ${imageHtml}
            <div class="card-content">
                <span class="card-date">${item.pubDate}</span>
                <h3 class="card-title">${item.title}</h3>
                <p class="card-summary">${item.summary}</p>
                <span class="card-link">Weiterlesen &rarr;</span>
            </div>
        `;
        list.appendChild(card);
    });

    contentDiv.innerHTML = '';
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
    const detailView = document.getElementById('detail-view');
    const content = detailView.querySelector('.detail-content');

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
}
