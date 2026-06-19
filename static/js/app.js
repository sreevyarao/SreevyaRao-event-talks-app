// State Management
let releases = [];
let selectedIds = new Set();
let currentFilter = 'all';
let searchQuery = '';
let activeTweetSource = null; // { type: 'single'|'multiple', data: [...] }

// DOM Elements
const loadingState = document.getElementById('loading-state');
const emptyState = document.getElementById('empty-state');
const emptyTitle = document.getElementById('empty-title');
const emptyMessage = document.getElementById('empty-message');
const retryBtn = document.getElementById('retry-btn');
const releasesList = document.getElementById('releases-list');
const refreshBtn = document.getElementById('refresh-btn');
const spinner = document.getElementById('spinner');
const connectionStatus = document.getElementById('connection-status');
const statusText = connectionStatus.querySelector('.status-text');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');
const filterTagsContainer = document.getElementById('filter-tags');
const floatingBar = document.getElementById('floating-bar');
const selectedCountEl = document.getElementById('selected-count');
const clearSelectionBtn = document.getElementById('clear-selection-btn');
const tweetSelectedBtn = document.getElementById('tweet-selected-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalUpdatesList = document.getElementById('modal-updates-list');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountText = document.getElementById('char-count-text');
const progressRingCircle = document.querySelector('.progress-ring__circle');
const suggestAiTweetBtn = document.getElementById('suggest-ai-tweet-btn');
const copyTweetBtn = document.getElementById('copy-tweet-btn');
const publishTweetBtn = document.getElementById('publish-tweet-btn');

// Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');
const toastIcon = document.getElementById('toast-icon');

// Progress Ring Circumference Calculations
const radius = progressRingCircle.r.baseVal.value;
const circumference = radius * 2 * Math.PI;
progressRingCircle.style.strokeDasharray = `${circumference} ${circumference}`;
progressRingCircle.style.strokeDashoffset = circumference;

// Emojis based on update category
const categoryEmojis = {
    'Feature': '🚀',
    'Change': '🛠️',
    'Issue': '⚠️',
    'Announcement': '📢',
    'Deprecation': '🚫',
    'Update': '💡'
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Setup Event Listeners
function setupEventListeners() {
    // Refresh actions
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));
    
    // Search input actions
    searchInput.addEventListener('input', debounce(() => {
        searchQuery = searchInput.value.trim().toLowerCase();
        clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
        renderReleases();
    }, 300));
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        renderReleases();
    });
    
    // Filter tags action
    filterTagsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-tag')) {
            document.querySelectorAll('.filter-tag').forEach(tag => tag.classList.remove('active'));
            e.target.classList.add('active');
            currentFilter = e.target.getAttribute('data-type');
            renderReleases();
        }
    });

    // Floating bar actions
    clearSelectionBtn.addEventListener('click', clearAllSelection);
    tweetSelectedBtn.addEventListener('click', () => {
        const selectedReleases = releases.filter(r => selectedIds.has(r.id));
        openTweetModal('multiple', selectedReleases);
    });

    // Modal actions
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    
    tweetTextarea.addEventListener('input', handleTweetTextareaInput);
    
    suggestAiTweetBtn.addEventListener('click', generateStructuredTweet);
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);
    publishTweetBtn.addEventListener('click', publishTweetToX);
}

// Fetch Release Notes
async function fetchReleases(force = false) {
    showLoading(true);
    setConnectionStatus('updating', 'Fetching...');
    
    try {
        const url = force ? '/api/releases?refresh=true' : '/api/releases';
        const response = await fetch(url);
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'Server error');
        }
        
        releases = await response.json();
        
        // Remove selections for IDs that no longer exist
        const currentIds = new Set(releases.map(r => r.id));
        selectedIds = new Set([...selectedIds].filter(id => currentIds.has(id)));
        
        updateFloatingBar();
        renderReleases();
        setConnectionStatus('synced', 'Synced');
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showErrorState('Failed to fetch release notes', error.message);
        setConnectionStatus('failed', 'Error');
    } finally {
        showLoading(false);
    }
}

// Set Connection Status Header
function setConnectionStatus(state, label) {
    connectionStatus.className = 'status-indicator';
    if (state === 'synced') {
        connectionStatus.classList.add('synced');
    } else if (state === 'updating') {
        connectionStatus.classList.add('loading');
        spinner.classList.add('spinning');
        refreshBtn.disabled = true;
    } else {
        connectionStatus.classList.add('error');
    }
    statusText.textContent = label;
    
    if (state !== 'updating') {
        spinner.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Show/Hide Loading
function showLoading(show) {
    if (show) {
        loadingState.style.display = 'flex';
        releasesList.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        loadingState.style.display = 'none';
    }
}

// Show Error/Empty Screen
function showErrorState(title, message) {
    loadingState.style.display = 'none';
    releasesList.style.display = 'none';
    emptyState.style.display = 'flex';
    emptyTitle.textContent = title;
    emptyMessage.textContent = message;
}

// Strip HTML tags helper
function stripHtml(htmlStr) {
    const tmp = document.createElement('DIV');
    tmp.innerHTML = htmlStr;
    return tmp.textContent || tmp.innerText || '';
}

// Render release cards
function renderReleases() {
    releasesList.innerHTML = '';
    
    // Filter & Search logic
    const filteredReleases = releases.filter(item => {
        // Filter tag check
        const typeMatch = currentFilter === 'all' || item.type.toLowerCase() === currentFilter.toLowerCase();
        
        // Search text check
        let searchMatch = true;
        if (searchQuery) {
            const rawContent = stripHtml(item.content).toLowerCase();
            const rawDate = item.date.toLowerCase();
            const rawType = item.type.toLowerCase();
            searchMatch = rawContent.includes(searchQuery) || rawDate.includes(searchQuery) || rawType.includes(searchQuery);
        }
        
        return typeMatch && searchMatch;
    });

    if (filteredReleases.length === 0) {
        releasesList.style.display = 'none';
        showErrorState('No updates match your criteria', 'Try resetting your type filter or entering different search keywords.');
        return;
    }

    emptyState.style.display = 'none';
    releasesList.style.display = 'grid';

    filteredReleases.forEach(item => {
        const card = document.createElement('div');
        card.className = `release-card type-${item.type.toLowerCase()}`;
        card.id = `card-${item.id}`;
        
        const isChecked = selectedIds.has(item.id);
        const emoji = categoryEmojis[item.type] || '💡';
        
        // Content with search term highlighting
        let displayContent = item.content;
        if (searchQuery) {
            displayContent = highlightText(displayContent, searchQuery);
        }
        
        card.innerHTML = `
            <div class="card-select">
                <div class="custom-checkbox ${isChecked ? 'checked' : ''}" data-id="${item.id}"></div>
            </div>
            <div class="card-main">
                <div class="card-meta">
                    <span class="card-date">${item.date}</span>
                    <span class="card-badge badge-${item.type.toLowerCase()}">${emoji} ${item.type}</span>
                </div>
                <div class="card-body">
                    ${displayContent}
                </div>
                <div class="card-actions">
                    <button class="btn-card-action btn-tweet-action" data-action="tweet" data-id="${item.id}">
                        <i class="fa-brands fa-x-twitter"></i> Tweet Update
                    </button>
                    ${item.link ? `
                        <a href="${item.link}" target="_blank" class="btn-card-action">
                            <i class="fa-solid fa-arrow-up-right-from-square"></i> Docs Link
                        </a>
                    ` : ''}
                </div>
            </div>
        `;
        
        // Add events directly to elements inside the card
        const checkbox = card.querySelector('.custom-checkbox');
        checkbox.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleSelection(item.id);
        });

        // Click card to toggle selection (except when clicking links or actions)
        card.addEventListener('click', (e) => {
            if (e.target.tagName !== 'A' && !e.target.closest('button') && !e.target.closest('a')) {
                toggleSelection(item.id);
            }
        });

        const tweetBtn = card.querySelector('.btn-tweet-action');
        tweetBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openTweetModal('single', [item]);
        });

        releasesList.appendChild(card);
    });
}

// Highlight text matches in HTML while preserving structures
function highlightText(htmlContent, query) {
    if (!query) return htmlContent;
    
    // Simple but tag-safe regex replacement for highlights
    // Match queries outside of HTML tags (<...>)
    const regex = new RegExp(`(${escapeRegExp(query)})(?![^<>]*>)`, 'gi');
    return htmlContent.replace(regex, '<mark>$1</mark>');
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Toggle Multi-Selection
function toggleSelection(id) {
    if (selectedIds.has(id)) {
        selectedIds.delete(id);
    } else {
        selectedIds.add(id);
    }
    
    // Update card checkbox UI
    const card = document.getElementById(`card-${id}`);
    if (card) {
        const checkbox = card.querySelector('.custom-checkbox');
        if (selectedIds.has(id)) {
            checkbox.classList.add('checked');
        } else {
            checkbox.classList.remove('checked');
        }
    }
    
    updateFloatingBar();
}

// Update Bottom Floating Selection Bar
function updateFloatingBar() {
    const size = selectedIds.size;
    selectedCountEl.textContent = size;
    
    if (size > 0) {
        floatingBar.classList.add('visible');
    } else {
        floatingBar.classList.remove('visible');
    }
}

// Clear all selection
function clearAllSelection() {
    selectedIds.clear();
    updateFloatingBar();
    document.querySelectorAll('.custom-checkbox').forEach(cb => cb.classList.remove('checked'));
}

// Open Tweet Composer Modal
function openTweetModal(type, dataList) {
    activeTweetSource = { type, data: dataList };
    
    // Populate updates list in modal
    modalUpdatesList.innerHTML = '';
    dataList.forEach(item => {
        const li = document.createElement('li');
        // Get text snippet for preview title
        const cleanText = stripHtml(item.content).replace(/\s+/g, ' ').substring(0, 70);
        li.textContent = `[${item.type}] ${item.date} - "${cleanText}..."`;
        modalUpdatesList.appendChild(li);
    });

    // Default Tweet template generation
    generateStructuredTweet(false);
    
    // Open modal
    tweetModal.classList.add('open');
    handleTweetTextareaInput();
    tweetTextarea.focus();
}

// Close Modal
function closeTweetModal() {
    tweetModal.classList.remove('open');
    activeTweetSource = null;
}

// Generate Structured Tweet Draft
function generateStructuredTweet(isUserClicked = true) {
    if (!activeTweetSource || !activeTweetSource.data.length) return;
    
    let draftText = "";
    
    if (activeTweetSource.type === 'single') {
        const item = activeTweetSource.data[0];
        const emoji = categoryEmojis[item.type] || '💡';
        const cleanContent = cleanReleaseText(item.content);
        
        // Draft format
        draftText = `${emoji} Google BigQuery ${item.type} (${item.date}):\n\n${cleanContent}\n\n`;
        
        if (item.link) {
            draftText += `Details: ${item.link}\n`;
        }
        draftText += `#GCP #BigQuery`;
    } else {
        // Multiple updates selected
        draftText = `📢 Google BigQuery Updates Digest:\n\n`;
        activeTweetSource.data.forEach((item, idx) => {
            const emoji = categoryEmojis[item.type] || '💡';
            const cleanContent = cleanReleaseText(item.content);
            const line = `${emoji} [${item.date}] ${cleanContent}`;
            // If text becomes too long, truncate item
            if ((draftText + line).length < 240) {
                draftText += `${line}\n`;
            }
        });
        
        draftText += `\n#GCP #BigQuery #CloudRun`;
    }
    
    // Truncate to maximum 280 characters if needed
    if (draftText.length > 280) {
        const hashtags = "\n#GCP #BigQuery";
        const trimmedLength = 280 - hashtags.length - 4; // leave room for '...'
        draftText = draftText.substring(0, trimmedLength) + "..." + hashtags;
    }
    
    tweetTextarea.value = draftText;
    handleTweetTextareaInput();
    
    if (isUserClicked) {
        showToast("Auto-formatted text applied!", "success");
    }
}

// Helper to clean and summarize raw HTML contents for the Tweet textarea
function cleanReleaseText(htmlContent) {
    let text = stripHtml(htmlContent);
    text = text.replace(/\s+/g, ' ').trim();
    // Truncate to a reasonable sentence length
    if (text.length > 130) {
        text = text.substring(0, 127) + "...";
    }
    return text;
}

// Handle key input and character counter ring update
function handleTweetTextareaInput() {
    const textLength = tweetTextarea.value.length;
    const remaining = 280 - textLength;
    
    charCountText.textContent = remaining;
    
    // Update progress ring offset
    const fraction = textLength / 280;
    const offset = circumference - (fraction * circumference);
    progressRingCircle.style.strokeDashoffset = Math.max(0, offset);
    
    // Style ring based on length
    if (remaining < 0) {
        progressRingCircle.style.stroke = "#ef4444"; // red
        charCountText.style.color = "#ef4444";
        publishTweetBtn.disabled = true;
    } else if (remaining < 30) {
        progressRingCircle.style.stroke = "#f59e0b"; // orange
        charCountText.style.color = "#f59e0b";
        publishTweetBtn.disabled = false;
    } else {
        progressRingCircle.style.stroke = "#06b6d4"; // cyan/primary
        charCountText.style.color = "var(--text-secondary)";
        publishTweetBtn.disabled = textLength === 0;
    }
}

// Copy Tweet text to clipboard
function copyTweetToClipboard() {
    const text = tweetTextarea.value;
    if (!text) return;
    
    navigator.clipboard.writeText(text)
        .then(() => {
            showToast("Copied to clipboard!", "success");
        })
        .catch(err => {
            console.error('Could not copy text: ', err);
            showToast("Failed to copy", "error");
        });
}

// Publish Tweet via Twitter Web Intent
function publishTweetToX() {
    const text = tweetTextarea.value;
    if (!text || text.length > 280) return;
    
    const intentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(intentUrl, '_blank');
    closeTweetModal();
    showToast("Opening X / Twitter...", "success");
}

// Custom Toast notification
function showToast(message, type = "success") {
    toastMessage.textContent = message;
    
    if (type === "success") {
        toastIcon.className = "fa-solid fa-check";
        toast.style.borderColor = "var(--primary)";
    } else {
        toastIcon.className = "fa-solid fa-triangle-exclamation";
        toast.style.borderColor = "var(--issue-color)";
    }
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Debounce helper
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}
