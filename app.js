// app.js - Logique de l'application

class LoreVaultApp {
    constructor() {
        this.currentFilter = {
            search: '',
            category: 'all',
            sort: 'date-desc'
        };
        this.editingMediaId = null;
        this.init();
    }

    init() {
        // Charger le thème
        this.loadTheme();
        // Mettre en place les écouteurs d'événements
        this.setupEventListeners();
        // Charger le brouillon s'il existe (appelé quand on ouvre le modal)
        this.checkDraft();
        // Afficher les médias au chargement
        this.renderMedia();
    }

    setupEventListeners() {
        // Recherche
        const searchInput = document.getElementById('search-input');
        searchInput.addEventListener('input', (e) => {
            this.currentFilter.search = e.target.value.toLowerCase();
            this.renderMedia();
        });

        // Filtre par catégorie (Sidebar Nav)
        const categoryNavItems = document.querySelectorAll('#category-nav .nav-item');
        categoryNavItems.forEach(item => {
            item.addEventListener('click', () => {
                // Update UI active state
                categoryNavItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');

                // Update Logic
                if (item.hasAttribute('data-category')) {
                    this.currentFilter.category = item.getAttribute('data-category');
                    // Reset sort if we came from favorites
                    if (this.currentFilter.sort === 'favorites') {
                        const sortEl = document.getElementById('sort-filter');
                        this.currentFilter.sort = sortEl ? sortEl.value : 'date-desc';
                    }
                } else if (item.hasAttribute('data-sort')) {
                    this.currentFilter.category = 'all';
                    this.currentFilter.sort = item.getAttribute('data-sort');
                }

                // Update Title in main view
                const titleEl = document.getElementById('current-category-title');
                if (titleEl) titleEl.textContent = item.querySelector('span').textContent;

                // Close sidebar on mobile after click
                const sidebar = document.querySelector('.sidebar');
                if (sidebar) sidebar.classList.remove('active');

                this.renderMedia();
            });
        });

        // Tri
        const sortFilter = document.getElementById('sort-filter');
        sortFilter.addEventListener('change', (e) => {
            this.currentFilter.sort = e.target.value;
            this.renderMedia();
        });

        // Note en temps réel
        const ratingInput = document.getElementById('media-rating');
        if (ratingInput) {
            ratingInput.addEventListener('input', (e) => {
                document.getElementById('rating-display').textContent = parseFloat(e.target.value).toFixed(1);
            });
        }

        // Auto-save sur le formulaire (chaque champ)
        const inputsClass = '.media-form input, .media-form select, .media-form textarea';
        document.querySelectorAll(inputsClass).forEach(el => {
            el.addEventListener('input', () => {
                if (!this.editingMediaId) {
                    this.saveCurrentDraft();
                }
            });
        });

        // Boutons Export/Import
        const btnExport = document.getElementById('btn-export');
        const btnImport = document.getElementById('btn-import');
        const inputFile = document.getElementById('file-import');

        if (btnExport) {
            btnExport.addEventListener('click', () => records.exportData());
        }

        if (btnImport && inputFile) {
            btnImport.addEventListener('click', () => inputFile.click());
            inputFile.addEventListener('change', (e) => {
                if (e.target.files.length > 0) {
                    records.importData(e.target.files[0]).then(success => {
                        if (success) {
                            alert("Données importées avec succès !");
                            this.renderMedia();
                        } else {
                            alert("Échec de l'importation. Le fichier est peut-être corrompu.");
                        }
                        e.target.value = ''; // Reset input
                    });
                }
            });
        }
    }

    // --- Draft Logic ---
    saveCurrentDraft() {
        const draft = {
            title: document.getElementById('media-title').value,
            category: document.getElementById('media-category').value,
            rating: document.getElementById('media-rating').value,
            image: document.getElementById('media-image').value,
            notes: document.getElementById('media-notes').value,
            synopsis: document.getElementById('media-synopsis')?.value || '',
            favorite: document.getElementById('media-favorite').checked
        };
        records.saveDraft(draft);
    }

    checkDraft() {
        const draft = records.loadDraft();
        if (draft && !this.editingMediaId) {
            // Remplir les champs avec le brouillon
            if (document.getElementById('media-title')) document.getElementById('media-title').value = draft.title || '';
            if (document.getElementById('media-category')) document.getElementById('media-category').value = draft.category || '';
            if (document.getElementById('media-rating')) {
                document.getElementById('media-rating').value = draft.rating || 5;
                document.getElementById('rating-display').textContent = parseFloat(draft.rating || 5).toFixed(1);
            }
            if (document.getElementById('media-image')) document.getElementById('media-image').value = draft.image || '';
            if (document.getElementById('media-notes')) document.getElementById('media-notes').value = draft.notes || '';
            if (document.getElementById('media-synopsis')) document.getElementById('media-synopsis').value = draft.synopsis || '';
            if (document.getElementById('media-favorite')) document.getElementById('media-favorite').checked = draft.favorite || false;
        }
    }

    // Filtrer et trier les médias
    getFilteredMedia() {
        let filtered = records.getAllMedia();

        // Épinglé en premier (Pinned items always first)
        const sortWithPinned = (a, b, sortFunc) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return sortFunc(a, b);
        };

        // Filtre de recherche
        if (this.currentFilter.search) {
            filtered = filtered.filter(m =>
                m.title.toLowerCase().includes(this.currentFilter.search) ||
                m.category.toLowerCase().includes(this.currentFilter.search)
            );
        }

        // Filtre par catégorie
        if (this.currentFilter.category !== 'all') {
            filtered = filtered.filter(m => m.category === this.currentFilter.category);
        }

        // Tri
        switch (this.currentFilter.sort) {
            case 'date-desc':
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => new Date(y.dateAdded) - new Date(x.dateAdded)));
                break;
            case 'date-asc':
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => new Date(x.dateAdded) - new Date(y.dateAdded)));
                break;
            case 'rating-desc':
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => y.rating - x.rating));
                break;
            case 'rating-asc':
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => x.rating - y.rating));
                break;
            case 'title-asc':
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => x.title.localeCompare(y.title)));
                break;
            case 'favorites':
                filtered = filtered.filter(m => m.favorite);
                filtered.sort((a, b) => sortWithPinned(a, b, (x, y) => y.rating - x.rating));
                break;
        }

        return filtered;
    }

    // Afficher les médias
    renderMedia() {
        const mediaGrid = document.getElementById('media-grid');
        const emptyState = document.getElementById('empty-state');
        const filtered = this.getFilteredMedia();

        if (filtered.length === 0) {
            mediaGrid.innerHTML = '';
            emptyState.classList.remove('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        mediaGrid.innerHTML = filtered.map(media => this.createMediaCard(media)).join('');
        this.updateGlobalCounters();
    }

    updateGlobalCounters() {
        const stats = records.getStats();
        const countSpan = document.getElementById('media-counter');
        if (countSpan) {
            countSpan.textContent = `${stats.total} œuvre${stats.total > 1 ? 's' : ''}`;
        }
    }

    // Créer une carte de média
    createMediaCard(media) {
        const imageHtml = media.image
            ? `<img src="${media.image}" alt="${media.title}" loading="lazy" onerror="this.parentElement.innerHTML='<i class=\"fas fa-image\"></i>'">`
            : '<i class="fas fa-image"></i>';

        const favoriteClass = media.favorite ? 'active' : '';
        const pinnedIcon = media.pinned ? `<i class="fas fa-thumbtack pinned-icon" style="color:var(--danger-color); position:absolute; top:10px; right:10px; z-index:10; font-size:1.2rem; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.5));"></i>` : '';

        let ratingClass = 'rating-mid';
        if (media.rating <= 4) ratingClass = 'rating-bad';
        else if (media.rating >= 8) ratingClass = 'rating-good';

        let badgeHtml = '';
        if (media.rating >= 9) badgeHtml = `<span class="badge badge-masterpiece"><i class="fas fa-crown"></i> Masterpiece</span>`;
        if (media.rating <= 4) badgeHtml = `<span class="badge badge-dropped"><i class="fas fa-skull"></i> Dropped</span>`;

        // Échapper les variables pour éviter XSS sur l'affichage
        const escapeHtml = (unsafe) => {
            return (unsafe || "").toString().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
        };

        const safeTitle = escapeHtml(media.title);
        const safeNotes = escapeHtml(media.notes);
        const safeSynopsis = escapeHtml(media.synopsis);
        const genresHtml = (media.genres || []).map(g => `<span class="genre-tag">${escapeHtml(g)}</span>`).join('');

        return `
            <div class="media-card" data-id="${media.id}" onclick="app.viewMediaDetails('${media.id}')">
                ${pinnedIcon}
                <div class="media-image">
                    ${imageHtml}
                    ${badgeHtml}
                </div>
                <div class="media-content">
                    <div class="media-header">
                        <div>
                            <div class="media-category">${media.category}</div>
                            <h3 class="media-title">${safeTitle}</h3>
                        </div>
                    </div>
                    ${genresHtml ? `<div class="media-genres" style="margin-bottom:8px; display:flex; flex-wrap:wrap; gap:4px; font-size:11px;">${genresHtml}</div>` : ''}
                    <div class="media-rating ${ratingClass}">
                        <i class="fas fa-star"></i>
                        <span>${media.rating.toFixed(1)}/10</span>
                    </div>
                    ${safeSynopsis || safeNotes ? `<p style="color: var(--text-secondary); font-size: 13px; margin-top: 8px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${safeSynopsis || safeNotes}</p>` : ''}
                    <div class="media-actions" onclick="event.stopPropagation()">
                        <button class="btn-action favorite ${favoriteClass}" onclick="app.toggleFavorite('${media.id}')">
                            <i class="${media.favorite ? 'fas' : 'far'} fa-star"></i>
                        </button>
                        <button class="btn-action" onclick="app.togglePin('${media.id}')" title="Épingler">
                            <i class="fas fa-thumbtack ${media.pinned ? 'active' : ''}"></i>
                        </button>
                        <button class="btn-action" onclick="app.editMedia('${media.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-action" onclick="app.deleteMedia('${media.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    // Basculer favori
    toggleFavorite(id) {
        records.toggleFavorite(id);
        this.renderMedia();
    }

    // Basculer épinglé
    togglePin(id) {
        const m = records.getMediaById(id);
        if (m) {
            records.updateMedia(id, { ...m, pinned: !m.pinned });
            this.renderMedia();
        }
    }

    // Voir les détails (Vue Read-only)
    viewMediaDetails(id) {
        // A implémenter dans une modale dédiée
    }

    // Éditer un média
    editMedia(id) {
        const media = records.getMediaById(id);
        if (!media) return;

        this.editingMediaId = id;
        document.getElementById('modal-title').innerHTML = '<i class="fas fa-edit"></i> Modifier le média';
        document.getElementById('media-id').value = id;
        document.getElementById('media-title').value = media.title;
        document.getElementById('media-category').value = media.category;
        document.getElementById('media-rating').value = media.rating;
        document.getElementById('rating-display').textContent = media.rating.toFixed(1);
        document.getElementById('media-image').value = media.image;
        document.getElementById('media-notes').value = media.notes;
        if (document.getElementById('media-synopsis')) document.getElementById('media-synopsis').value = media.synopsis || '';
        document.getElementById('media-favorite').checked = media.favorite;

        document.getElementById('media-modal').classList.remove('hidden');
    }

    // Supprimer un média
    deleteMedia(id) {
        const media = records.getMediaById(id);
        if (!media) return;

        // Popup native (bientôt modale personnalisée)
        if (confirm(`Êtes-vous sûr de vouloir supprimer définitivement "${media.title}" ?`)) {
            records.deleteMedia(id);
            this.renderMedia();
        }
    }

    // Soumettre le formulaire
    submitMediaForm(e) {
        e.preventDefault();

        const mediaData = {
            title: document.getElementById('media-title').value,
            category: document.getElementById('media-category').value,
            rating: document.getElementById('media-rating').value,
            image: document.getElementById('media-image').value,
            notes: document.getElementById('media-notes').value,
            synopsis: document.getElementById('media-synopsis') ? document.getElementById('media-synopsis').value : '',
            favorite: document.getElementById('media-favorite').checked
        };

        const mediaId = document.getElementById('media-id').value;

        try {
            if (mediaId) {
                // Mise à jour
                records.updateMedia(mediaId, mediaData);
            } else {
                // Ajout (peut throw si doublon)
                records.addMedia(mediaData);
            }
            this.renderMedia();
            closeMediaModal();
        } catch (error) {
            alert(error.message); // Affiche l'erreur de doublon
        }
    }

    // Afficher les statistiques
    showStats() {
        const stats = records.getStats();
        const achievements = records.getAchievements();
        const statsContent = document.getElementById('stats-content');

        const categoryStatsHtml = Object.entries(stats.byCategory)
            .sort((a, b) => b[1] - a[1])
            .map(([category, count]) => `
                <div class="category-item">
                    <span class="category-name">${category}</span>
                    <span class="category-count">${count}</span>
                </div>
            `).join('');

        const achievementsHtml = achievements.map(achievement => `
            <div class="achievement-card ${achievement.unlocked ? 'unlocked' : 'locked'}">
                <div class="achievement-icon">${achievement.icon}</div>
                <div class="achievement-info">
                    <h4>${achievement.title}</h4>
                    <p>${achievement.description}</p>
                </div>
            </div>
        `).join('');

        const topRatedHtml = stats.topRated.map(media => `
            <div class="category-item">
                <span class="category-name">${media.title}</span>
                <span class="category-count">${media.rating.toFixed(1)}</span>
            </div>
        `).join('');

        statsContent.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card">
                    <i class="fas fa-layer-group"></i>
                    <div class="stat-value">${stats.total}</div>
                    <div class="stat-label">Médias</div>
                </div>
                <div class="stat-card">
                    <i class="fas fa-star" style="color:var(--warning-color);"></i>
                    <div class="stat-value">${stats.favorites}</div>
                    <div class="stat-label">Favoris</div>
                </div>
                <div class="stat-card">
                    <i class="fas fa-chart-line"></i>
                    <div class="stat-value">${stats.averageRating}</div>
                    <div class="stat-label">Note moyenne</div>
                </div>
                <div class="stat-card">
                    <i class="fas fa-tags"></i>
                    <div class="stat-value">${Object.keys(stats.byCategory).length}</div>
                    <div class="stat-label">Catégories</div>
                </div>
            </div>

            ${stats.topRated.length > 0 ? `
                <div class="category-stats">
                    <h3><i class="fas fa-trophy"></i> Top 5 - Meilleurs médias</h3>
                    <div class="category-list">
                        ${topRatedHtml}
                    </div>
                </div>
            ` : ''}

            ${Object.keys(stats.byCategory).length > 0 ? `
                <div class="category-stats">
                    <h3><i class="fas fa-chart-pie"></i> Répartition par catégorie</h3>
                    <div class="category-list">
                        ${categoryStatsHtml}
                    </div>
                </div>
            ` : ''}

            <div class="achievements-section">
                <h3><i class="fas fa-medal"></i> Réalisations</h3>
                <div class="achievements-grid">
                    ${achievementsHtml}
                </div>
            </div>
        `;

        document.getElementById('stats-modal').classList.remove('hidden');
    }

    // Gestion des thèmes
    loadTheme() {
        const theme = records.loadTheme();
        document.documentElement.setAttribute('data-theme', theme);
    }

    setTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        records.saveTheme(theme);
    }
}

// Initialiser l'app
const app = new LoreVaultApp();
