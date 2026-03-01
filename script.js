// script.js - Gestion des événements UI et API Jikan

// --- API Jikan Integration ---
let searchTimeout = null;
// --- Autocomplétion Multi-API ---
let typingTimer;
const doneTypingInterval = 500; // ms

function setupAutocomplete() {
    const input = document.getElementById('media-title');
    const sugg = document.getElementById('api-suggestions');
    const categorySelect = document.getElementById('media-category');

    if (!input || !sugg || !categorySelect) return;

    // Fermer les suggestions si on clique ailleurs
    document.addEventListener('click', (e) => {
        if (e.target !== input && e.target !== sugg && !sugg.contains(e.target)) {
            hideSuggestions();
        }
    });

    input.addEventListener('input', () => {
        clearTimeout(typingTimer);
        const query = input.value.trim();
        const category = categorySelect.value;

        if (query.length < 3 || !category) {
            hideSuggestions();
            return;
        }

        sugg.innerHTML = '<li class="suggestion-item"><div class="suggestion-info"><span style="color:var(--text-secondary);"><i class="fas fa-spinner fa-spin"></i> Recherche en cours...</span></div></li>';
        sugg.classList.remove('hidden');

        typingTimer = setTimeout(() => {
            fetchMediaData(query, category);
        }, doneTypingInterval);
    });

    // Cacher suggestions on blur, with delay to allow click
    input.addEventListener('blur', () => {
        setTimeout(() => hideSuggestions(), 200);
    });
}

async function fetchMediaData(query, category) {
    const sugg = document.getElementById('api-suggestions');
    try {
        let results = [];
        const encodedQuery = encodeURIComponent(query);

        if (category === 'Anime' || category === 'Manga') {
            const type = category.toLowerCase();
            const res = await fetch(`https://api.jikan.moe/v4/${type}?q=${encodedQuery}&limit=5`);
            if (!res.ok) throw new Error('Jikan API Rate Limit ou Erreur interne');
            const data = await res.json();
            results = (data.data || []).map(item => ({
                title: item.title_english || item.title,
                image: item.images?.jpg?.image_url || '',
                score: item.score || 5,
                synopsis: item.synopsis ? item.synopsis.replace('[Written by MAL Rewrite]', '').trim() : '',
                year: item.year || (item.published?.prop?.from?.year) || '',
                type: category
            }));
        }
        else if (category === 'Série') {
            const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodedQuery}`);
            if (!res.ok) throw new Error('TVMaze API Erreur interne');
            const data = await res.json();
            results = data.slice(0, 5).map(item => ({
                title: item.show.name,
                image: item.show.image?.medium || '',
                score: item.show.rating?.average || 5,
                synopsis: item.show.summary ? item.show.summary.replace(/<[^>]*>?/gm, '') : '',
                year: item.show.premiered ? item.show.premiered.substring(0, 4) : '',
                type: 'Série'
            }));
        }
        else if (category === 'Film' || category === 'Podcast') {
            const entity = category === 'Film' ? 'movie' : 'podcast';
            const res = await fetch(`https://itunes.apple.com/search?term=${encodedQuery}&entity=${entity}&limit=5`);
            if (!res.ok) throw new Error('iTunes API Erreur interne');
            const data = await res.json();
            results = (data.results || []).map(item => ({
                title: item.trackName || item.collectionName,
                image: item.artworkUrl100 ? item.artworkUrl100.replace('100x100', '600x600') : '',
                score: 5, // iTunes n'a pas toujours de score direct facile
                synopsis: item.longDescription || item.description || '',
                year: item.releaseDate ? item.releaseDate.substring(0, 4) : '',
                type: category
            }));
        }
        else if (category === 'Livre' || category === 'Light Novel' || category === 'BD/Comics') {
            const res = await fetch(`https://openlibrary.org/search.json?q=${encodedQuery}&limit=5`);
            if (!res.ok) throw new Error('Open Library API Erreur interne');
            const data = await res.json();
            results = (data.docs || []).map(item => ({
                title: item.title,
                image: item.cover_i ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg` : '',
                score: item.ratings_average ? (item.ratings_average * 2).toFixed(1) : 5, // OpenLib is out of 5 usually
                synopsis: item.first_sentence ? (typeof item.first_sentence === 'string' ? item.first_sentence : item.first_sentence[0]) : '',
                year: item.first_publish_year || '',
                type: category
            }));
        }
        else if (category === 'Webtoon') {
            const res = await fetch(`https://api.jikan.moe/v4/manga?q=${encodedQuery}&type=manhwa&limit=5`);
            if (!res.ok) throw new Error('Jikan API Webtoon Erreur');
            const data = await res.json();
            results = (data.data || []).map(item => ({
                title: item.title_english || item.title,
                image: item.images?.jpg?.image_url || '',
                score: item.score || 5,
                synopsis: item.synopsis ? item.synopsis.replace('[Written by MAL Rewrite]', '').trim() : '',
                year: item.published?.prop?.from?.year || '',
                type: category
            }));
        }
        else if (category === 'Jeux vidéo') {
            const rawgKey = 'ca736487eccc41efbee06cc44ef5ac42';
            const res = await fetch(`https://api.rawg.io/api/games?key=${rawgKey}&search=${encodedQuery}&page_size=5`);
            if (!res.ok) throw new Error('RAWG API Jeux Erreur');
            const data = await res.json();
            results = (data.results || []).map(item => ({
                title: item.name,
                image: item.background_image || '',
                score: item.rating ? (item.rating * 2).toFixed(1) : 5, // L'API RAWG fournit des notes sur 5, je multiplie par 2 pour s'aligner avec ton système sur 10.
                synopsis: '', // L'API de recherche listant les résultats ne fournit pas directement la description
                year: item.released ? item.released.substring(0, 4) : '',
                type: category
            }));
        }
        else if (category === 'Créateur de contenu') {
            // YouTube API V3 reqiert une clé (VOTRE_YOUTUBE_API_KEY)
            // On utilise iTunes Podcasts comme solution alternative temporaire gratuite
            const res = await fetch(`https://itunes.apple.com/search?term=${encodedQuery}&entity=podcast&limit=5`);
            if (!res.ok) throw new Error('iTunes API Créateurs Erreur');
            const data = await res.json();
            results = (data.results || []).map(item => ({
                title: item.collectionName || item.trackName,
                image: item.artworkUrl100 ? item.artworkUrl100.replace('100x100', '600x600') : '',
                score: 5,
                synopsis: item.collectionName + " - " + (item.artistName || ''),
                year: item.releaseDate ? item.releaseDate.substring(0, 4) : '',
                type: category
            }));
        }
        else {
            sugg.innerHTML = '<li class="suggestion-item"><div class="suggestion-info"><span style="color:var(--text-secondary);">Recherche automatique non dispo pour cette catégorie.</span></div></li>';
            return;
        }

        if (results.length === 0) {
            sugg.innerHTML = '<li class="suggestion-item"><div class="suggestion-info"><span style="color:var(--text-secondary);">Aucun résultat trouvé.</span></div></li>';
            return;
        }

        sugg.innerHTML = results.map(item => `
            <li class="suggestion-item" onclick='selectMediaItem(${JSON.stringify(item).replace(/'/g, "&#39;")})'>
                ${item.image ? `<img src="${item.image}" alt="${item.title}" style="width:40px; height:55px; object-fit:cover; border-radius:4px;">` : '<div style="width:40px; height:55px; background:var(--surface-light); border-radius:4px; display:flex; align-items:center; justify-content:center;"><i class="fas fa-image" style="color:var(--text-secondary)"></i></div>'}
                <div class="suggestion-info">
                    <strong style="color:var(--text-primary); font-size:0.95rem;">${item.title}</strong>
                    <span style="color:var(--text-secondary); font-size:0.8rem;">
                        ${item.year ? item.year + ' • ' : ''} <i class="fas fa-star" style="color:var(--warning-color); font-size:0.7rem;"></i> ${Number(item.score).toFixed(1)}
                    </span>
                </div>
            </li>
        `).join('');
    } catch (error) {
        console.error("Erreur API:", error);
        sugg.innerHTML = '<li style="text-align:center; padding:10px; color:var(--danger-color);">Erreur de connexion API</li>';
    }
}

function selectMediaItem(item) {
    document.getElementById('media-title').value = item.title;
    if (item.image) document.getElementById('media-image').value = item.image;
    if (item.score) {
        document.getElementById('media-rating').value = item.score;
        document.getElementById('rating-display').textContent = Number(item.score).toFixed(1);
    }
    if (item.synopsis) document.getElementById('media-synopsis').value = item.synopsis;

    // Déclencher l'event input pour les handlers (auto-save)
    document.getElementById('media-title').dispatchEvent(new Event('input'));

    hideSuggestions();
}

function hideSuggestions() {
    const sugg = document.getElementById('api-suggestions');
    if (sugg) sugg.classList.add('hidden');
}

// Initialiser l'autocomplete au chargement global
document.addEventListener('DOMContentLoaded', () => {
    setupAutocomplete();

    // Événements des boutons
    const addBtn = document.getElementById('add-media-btn');
    if (addBtn) addBtn.addEventListener('click', openAddModal);

    const setBtn = document.getElementById('settings-toggle');
    if (setBtn) setBtn.addEventListener('click', openSettingsModal);

    const statBtn = document.getElementById('stats-toggle');
    if (statBtn) statBtn.addEventListener('click', openStatsModal);
});

// Ouvrir/Fermer les modals
function openAddModal() {
    if (app) app.editingMediaId = null;
    document.getElementById('modal-title').innerHTML = '<i class="fas fa-plus"></i> Ajouter un média';
    document.getElementById('media-form').reset();
    document.getElementById('media-id').value = '';
    document.getElementById('rating-display').textContent = '5.0';
    if (app) app.checkDraft(); // Recharger le draft s'il existe
    document.getElementById('media-modal').classList.remove('hidden');
}

function closeMediaModal() {
    document.getElementById('media-modal').classList.add('hidden');
    if (app) app.editingMediaId = null;
    // On cache aussi l'autocomplete si ouvert
    const sugg = document.getElementById('api-suggestions');
    if (sugg) sugg.classList.add('hidden');
}

function openSettingsModal() {
    const sm = document.getElementById('settings-modal');
    if (sm) sm.classList.remove('hidden');
}

function closeSettingsModal() {
    const sm = document.getElementById('settings-modal');
    if (sm) sm.classList.add('hidden');
}

function openStatsModal() {
    if (app) app.showStats();
}

function closeStatsModal() {
    document.getElementById('stats-modal').classList.add('hidden');
}

// Fermer les modals en cliquant sur le fond
window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
        closeMediaModal();
        closeSettingsModal();
        closeStatsModal();
    }
});

// Soumettre le formulaire
const mForm = document.getElementById('media-form');
if (mForm) {
    mForm.addEventListener('submit', (e) => {
        if (app) app.submitMediaForm(e);
    });
}

// Changer le thème (Maintenant dans la modale Settings)
document.querySelectorAll('.theme-card').forEach(card => {
    card.addEventListener('click', () => {
        const theme = card.getAttribute('data-theme');
        if (app) app.setTheme(theme);
        // Optionnel : ne pas fermer toute la modale de réglages juste pour ça, juste réappliquer
        // closeSettingsModal();
    });
});

// Escape pour fermer les modals
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeMediaModal();
        closeSettingsModal();
        closeStatsModal();
    }
});

// Afficher les informations de confidentialité
function showPrivacyInfo(e) {
    e.preventDefault();
    alert(
        '🔒 LoreVault respecte votre vie privée\n\n' +
        '✓ Aucun compte utilisateur requis\n' +
        '✓ Aucune synchronisation cloud\n' +
        '✓ Aucun tracking ou publicité\n' +
        '✓ Toutes vos données restent sur votre appareil\n' +
        '✓ Stockage 100% local via localStorage\n\n' +
        'Vos données vous appartiennent. Toujours.'
    );
}
