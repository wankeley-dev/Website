/**
 * SOTE Ghana Content Loader
 * Dynamically loads content from JSON files (GitHub Pages & admin.html CMS compatible)
 */

(function () {
    'use strict';

    const CONTENT_PATH = 'content/';
    const cache = {};

    /* ------------------------------------------
       Fetch & Cache JSON
    ------------------------------------------ */
    async function fetchContent(filename) {
        if (cache[filename]) return cache[filename];

        try {
            const response = await fetch(CONTENT_PATH + filename);
            if (!response.ok) throw new Error(`Failed to load ${filename}`);
            const data = await response.json();
            cache[filename] = data;
            return data;
        } catch (error) {
            console.error(`Error loading ${filename}:`, error);
            return null;
        }
    }

    function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        if (Number.isNaN(date.getTime())) return dateStr;
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    }

    function formatProjectDates(startDate, endDate, status) {
        if (!startDate) return status ? capitalize(status) : 'Ongoing';
        const start = new Date(startDate).getFullYear();
        if (endDate) {
            return `${start} – ${new Date(endDate).getFullYear()}`;
        }
        return `${start} – Present`;
    }

    function formatEventTime(timeStr) {
        if (!timeStr) return 'Time TBA';
        const parts = timeStr.split(':');
        if (parts.length < 2) return timeStr;
        const hour = parseInt(parts[0], 10);
        const mins = parts[1];
        if (Number.isNaN(hour)) return timeStr;
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const h12 = hour % 12 || 12;
        return `${h12}:${mins} ${ampm}`;
    }

    function capitalize(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function estimateReadTime(text) {
        const words = (text || '').trim().split(/\s+/).filter(Boolean).length;
        const mins = Math.max(1, Math.round(words / 200));
        return `${mins} min read`;
    }

    function postRenderEnhance(container) {
        if (window.SOTEUI && typeof window.SOTEUI.refreshIcons === 'function') {
            window.SOTEUI.refreshIcons();
        }
        if (window.SOTEMotion && typeof window.SOTEMotion.observeReveals === 'function') {
            window.SOTEMotion.observeReveals(container);
        }
    }

    /* ------------------------------------------
       Apply Site Config (Colors, Hero, Social)
    ------------------------------------------ */
    async function applySiteConfig() {
        const config = await fetchContent('site-config.json');
        if (!config) return null;

        if (config.colors) {
            const root = document.documentElement;
            if (config.colors.primary) root.style.setProperty('--primary', config.colors.primary);
            if (config.colors.primaryLight) root.style.setProperty('--primary-light', config.colors.primaryLight);
            if (config.colors.primaryDark) root.style.setProperty('--primary-dark', config.colors.primaryDark);
            if (config.colors.secondary) root.style.setProperty('--secondary', config.colors.secondary);
            if (config.colors.accent) root.style.setProperty('--accent', config.colors.accent);
            if (config.colors.accentLight) root.style.setProperty('--accent-light', config.colors.accentLight);
        }

        // Update hero content only on homepage
        const heroContent = document.querySelector('.hero .hero-content');
        if (heroContent && config.hero) {
            const badge = heroContent.querySelector('.hero-badges');
            const title = heroContent.querySelector('.hero-title');
            const text = heroContent.querySelector('.hero-text');

            if (badge && config.hero.badge) {
                badge.textContent = config.hero.badge.replace(/[\u{1F300}-\u{1FAFF}]/gu, '').trim();
            }
            if (title && config.hero.title) title.innerHTML = config.hero.title;
            if (text && config.hero.subtitle) text.textContent = config.hero.subtitle;
        }

        // Strictly scope stats update to homepage .hero .hero-stats so subpages are never overwritten
        const heroStatsContainer = document.querySelector('.hero .hero-stats');
        if (heroStatsContainer && config.stats && config.stats.length > 0) {
            const statItems = heroStatsContainer.querySelectorAll('.stat-item');
            config.stats.forEach((stat, index) => {
                if (!statItems[index]) return;
                const number = statItems[index].querySelector('.stat-number');
                const label = statItems[index].querySelector('.stat-label');
                if (number && stat.value) {
                    const numeric = parseInt(String(stat.value).replace(/[^0-9]/g, ''), 10);
                    const suffix = String(stat.value).replace(/[0-9,.\s]/g, '');
                    if (!Number.isNaN(numeric)) {
                        number.setAttribute('data-value', String(numeric));
                        number.setAttribute('data-suffix', suffix);
                        number.dataset.counted = 'false';
                    }
                    number.textContent = stat.value;
                }
                if (label && stat.label) label.textContent = stat.label;
            });

            if (window.SOTEMotion && typeof window.SOTEMotion.initCountUp === 'function') {
                window.SOTEMotion.initCountUp(heroStatsContainer);
            }
        }

        // Update social links safely across footer/drawer/contact
        if (config.social) {
            const platforms = ['facebook', 'twitter', 'instagram', 'linkedin'];
            document.querySelectorAll('.social-links').forEach(group => {
                const links = group.querySelectorAll('.social-link');
                links.forEach((link, index) => {
                    const key = link.getAttribute('data-platform') || platforms[index];
                    if (key && config.social[key] && config.social[key] !== '#') {
                        link.href = config.social[key];
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                    }
                });
            });
        }

        if (config.footer && config.footer.copyright) {
            document.querySelectorAll('.footer-bottom > p:first-child').forEach(paragraph => {
                paragraph.textContent = `\u00a9 ${config.footer.copyright}`;
            });
        }

        return config;
    }

    /* ------------------------------------------
       Render Projects + Interactive Filter + Modal
    ------------------------------------------ */
    let cachedProjects = [];

    function buildProjectCardHTML(project) {
        const status = (project.status || 'ongoing').toLowerCase();
        const statusLabel = status === 'completed' ? 'Completed' : status === 'planned' ? 'Planned' : 'Ongoing';
        const firstImpact = Array.isArray(project.impact) && project.impact.length ? project.impact[0] : '';

        return `
            <article class="project-card reveal" tabindex="0" role="button"
                aria-label="View case study: ${escapeHTML(project.title)}"
                data-project-id="${escapeHTML(project.id)}">
                <div class="project-image">
                    <img src="${escapeHTML(project.image)}" alt="${escapeHTML(project.title)}" loading="lazy">
                    <div class="project-overlay"></div>
                    <div class="project-badges">
                        <span class="project-category">${escapeHTML(project.category)}</span>
                        <span class="project-status project-status--${escapeHTML(status)}">${statusLabel}</span>
                    </div>
                </div>
                <div class="project-content">
                    <h3 class="project-title">${escapeHTML(project.title)}</h3>
                    <p class="project-text">${escapeHTML(project.description)}</p>
                    ${firstImpact ? `
                        <span class="project-impact-pill">
                            <i data-lucide="trending-up" aria-hidden="true"></i>
                            ${escapeHTML(firstImpact)}
                        </span>
                    ` : ''}
                    <div class="project-meta">
                        <span><i data-lucide="map-pin" aria-hidden="true"></i> ${escapeHTML(project.location)}</span>
                        <span><i data-lucide="calendar" aria-hidden="true"></i> ${escapeHTML(formatProjectDates(project.startDate, project.endDate, project.status))}</span>
                    </div>
                    <span class="project-footer-link">
                        View Case Study <i data-lucide="arrow-up-right" aria-hidden="true"></i>
                    </span>
                </div>
            </article>
        `;
    }

    function wireProjectCards(container) {
        container.querySelectorAll('.project-card[data-project-id]').forEach(card => {
            const id = card.getAttribute('data-project-id');
            card.addEventListener('click', () => window.showProjectDetail(id));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    window.showProjectDetail(id);
                }
            });
        });
    }

    async function renderProjects(containerId, options = {}) {
        const container = document.getElementById(containerId) || document.querySelector('.projects-grid');
        if (!container) return;

        const projectsData = await fetchContent('projects.json');
        if (!projectsData || !Array.isArray(projectsData.projects)) {
            container.innerHTML = '<p class="loading-state">Unable to load projects at this time.</p>';
            return;
        }

        let projects = projectsData.projects.filter(p => p.published !== false);
        cachedProjects = projects;

        const isFeaturedOnly = options.featured || container.getAttribute('data-featured') === 'true';
        const limit = options.limit || (isFeaturedOnly ? 3 : null);

        const paint = (category = 'all') => {
            let list = category === 'all'
                ? projects
                : projects.filter(p => (p.category || '').toLowerCase() === category.toLowerCase());

            if (isFeaturedOnly) list = list.filter(p => p.featured);
            if (limit) list = list.slice(0, limit);

            if (!list.length) {
                container.innerHTML = '<p class="no-events">No projects found in this category yet.</p>';
                return;
            }

            container.innerHTML = list.map(buildProjectCardHTML).join('');
            wireProjectCards(container);
            postRenderEnhance(container);
        };

        paint('all');

        // Wire filter pills if present on page
        const filterBar = document.querySelector('.filter-bar[data-filter-target="projects"]');
        if (filterBar) {
            filterBar.querySelectorAll('.filter-pill').forEach(btn => {
                btn.addEventListener('click', () => {
                    filterBar.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    paint(btn.getAttribute('data-filter') || 'all');
                });
            });
        }
    }

    window.showProjectDetail = async function (projectId) {
        if (!cachedProjects.length) {
            const data = await fetchContent('projects.json');
            cachedProjects = (data && data.projects) || [];
        }
        const project = cachedProjects.find(p => p.id === projectId);
        if (!project || !window.SOTEUI) return;

        const paragraphs = (project.fullDescription || project.description || '')
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map(p => `<p>${escapeHTML(p)}</p>`)
            .join('');

        const impactItems = Array.isArray(project.impact) && project.impact.length
            ? `
                <div class="sote-modal-impact">
                    <h4>Measured Impact</h4>
                    <ul>
                        ${project.impact.map(item => `
                            <li>
                                <i data-lucide="check-circle-2" aria-hidden="true"></i>
                                <span>${escapeHTML(item)}</span>
                            </li>
                        `).join('')}
                    </ul>
                </div>
            ` : '';

        const statusLabel = capitalize(project.status || 'ongoing');

        const html = `
            <div class="sote-modal-media">
                <img src="${escapeHTML(project.image)}" alt="${escapeHTML(project.title)}">
            </div>
            <div class="sote-modal-body">
                <div class="sote-modal-meta">
                    <span class="sote-modal-tag">${escapeHTML(project.category)}</span>
                    <span class="sote-modal-meta-item"><i data-lucide="map-pin" aria-hidden="true"></i> ${escapeHTML(project.location)}</span>
                    <span class="sote-modal-meta-item"><i data-lucide="calendar" aria-hidden="true"></i> ${escapeHTML(formatProjectDates(project.startDate, project.endDate, project.status))}</span>
                    <span class="sote-modal-meta-item"><i data-lucide="activity" aria-hidden="true"></i> ${escapeHTML(statusLabel)}</span>
                </div>
                <h2 class="sote-modal-title">${escapeHTML(project.title)}</h2>
                <div class="sote-modal-text">${paragraphs}</div>
                ${impactItems}
                <div class="sote-modal-footer">
                    <a href="contact.html" class="btn btn-primary">
                        Support This Initiative <i data-lucide="arrow-right" aria-hidden="true"></i>
                    </a>
                    <button type="button" class="btn btn-outline-dark" data-modal-dismiss>Close</button>
                </div>
            </div>
        `;

        window.SOTEUI.openModal(html, project.title);
        const dismissBtn = document.querySelector('[data-modal-dismiss]');
        if (dismissBtn) dismissBtn.addEventListener('click', window.SOTEUI.closeModal);
    };

    /* ------------------------------------------
       Render News + Category Filter + Load More + Modal
    ------------------------------------------ */
    let cachedArticles = [];

    function buildNewsCardHTML(article, isFeaturedLead) {
        return `
            <article class="news-card reveal${isFeaturedLead ? ' news-card--featured' : ''}">
                <div class="news-image">
                    <img src="${escapeHTML(article.image)}" alt="${escapeHTML(article.title)}" loading="lazy">
                    ${article.category ? `<span class="news-category-badge">${escapeHTML(article.category)}</span>` : ''}
                </div>
                <div class="news-content">
                    <span class="news-date">
                        <i data-lucide="calendar" aria-hidden="true"></i>
                        ${escapeHTML(formatDate(article.date))}
                    </span>
                    <h3 class="news-title">${escapeHTML(article.title)}</h3>
                    <p class="news-excerpt">${escapeHTML(article.excerpt)}</p>
                    <button type="button" class="text-link" data-news-id="${escapeHTML(article.id)}">
                        Read Story <i data-lucide="arrow-right" aria-hidden="true"></i>
                    </button>
                </div>
            </article>
        `;
    }

    async function renderNews(containerId, options = {}) {
        const container = document.getElementById(containerId) || document.querySelector('.news-grid');
        if (!container) return;

        const newsData = await fetchContent('news.json');
        if (!newsData || !Array.isArray(newsData.articles)) {
            container.innerHTML = '<p class="loading-state">Unable to load news articles at this time.</p>';
            return;
        }

        const allArticles = newsData.articles.filter(a => a.published !== false);
        cachedArticles = allArticles;

        const loadMoreBtn = document.getElementById('loadMoreNewsBtn');
        const filterBar = document.querySelector('.filter-bar[data-filter-target="news"]');

        let currentCategory = 'all';
        let visibleCount = options.limit || (loadMoreBtn ? 4 : allArticles.length);

        const paint = () => {
            let filtered = currentCategory === 'all'
                ? allArticles
                : allArticles.filter(a => (a.category || '').toLowerCase() === currentCategory.toLowerCase());

            if (options.featured) {
                filtered = filtered.filter(a => a.featured);
            }

            const slice = filtered.slice(0, visibleCount);
            if (!slice.length) {
                container.innerHTML = '<p class="no-events">No stories published in this category yet.</p>';
                if (loadMoreBtn) loadMoreBtn.style.display = 'none';
                return;
            }

            container.innerHTML = slice.map((article, idx) =>
                buildNewsCardHTML(article, currentCategory === 'all' && idx === 0 && !options.featured)
            ).join('');

            container.querySelectorAll('[data-news-id]').forEach(btn => {
                btn.addEventListener('click', () => window.showNewsDetail(btn.getAttribute('data-news-id')));
            });

            if (loadMoreBtn) {
                const remaining = filtered.length - slice.length;
                if (remaining > 0) {
                    loadMoreBtn.style.display = 'inline-flex';
                    loadMoreBtn.textContent = `Load More Stories (${remaining})`;
                } else {
                    loadMoreBtn.style.display = 'none';
                }
            }

            postRenderEnhance(container);
        };

        paint();

        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                visibleCount += 6;
                paint();
            });
        }

        if (filterBar) {
            filterBar.querySelectorAll('.filter-pill').forEach(btn => {
                btn.addEventListener('click', () => {
                    filterBar.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentCategory = btn.getAttribute('data-filter') || 'all';
                    visibleCount = currentCategory === 'all' ? 4 : allArticles.length;
                    paint();
                });
            });
        }
    }

    window.showNewsDetail = async function (articleId) {
        if (!cachedArticles.length) {
            const data = await fetchContent('news.json');
            cachedArticles = (data && data.articles) || [];
        }
        const article = cachedArticles.find(a => a.id === articleId);
        if (!article || !window.SOTEUI) return;

        const bodyText = article.content || article.excerpt || '';
        const paragraphs = bodyText
            .split(/\n\s*\n/)
            .filter(Boolean)
            .map(p => `<p>${escapeHTML(p)}</p>`)
            .join('');

        const html = `
            <div class="sote-modal-media">
                <img src="${escapeHTML(article.image)}" alt="${escapeHTML(article.title)}">
            </div>
            <div class="sote-modal-body">
                <div class="sote-modal-meta">
                    ${article.category ? `<span class="sote-modal-tag">${escapeHTML(article.category)}</span>` : ''}
                    <span class="sote-modal-meta-item"><i data-lucide="calendar" aria-hidden="true"></i> ${escapeHTML(formatDate(article.date))}</span>
                    <span class="sote-modal-meta-item"><i data-lucide="clock" aria-hidden="true"></i> ${escapeHTML(estimateReadTime(bodyText))}</span>
                </div>
                <h2 class="sote-modal-title">${escapeHTML(article.title)}</h2>
                <div class="sote-modal-text">${paragraphs}</div>
                <div class="sote-modal-footer">
                    <a href="contact.html" class="btn btn-primary">
                        Get Involved <i data-lucide="arrow-right" aria-hidden="true"></i>
                    </a>
                    <button type="button" class="btn btn-outline-dark" data-modal-dismiss>Close Article</button>
                </div>
            </div>
        `;

        window.SOTEUI.openModal(html, article.title);
        const dismissBtn = document.querySelector('[data-modal-dismiss]');
        if (dismissBtn) dismissBtn.addEventListener('click', window.SOTEUI.closeModal);
    };

    /* ------------------------------------------
       Render Events + Smart Upcoming/Past Tabs
    ------------------------------------------ */
    async function renderEvents(containerId, options = {}) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const eventsData = await fetchContent('events.json');
        if (!eventsData || !Array.isArray(eventsData.events)) {
            container.innerHTML = '<p class="loading-state">Unable to load events at this time.</p>';
            return;
        }

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const published = eventsData.events
            .filter(e => e.published !== false)
            .sort((a, b) => new Date(b.date) - new Date(a.date));

        const upcomingCount = published.filter(e => new Date(e.date) >= now).length;
        const filterBar = document.querySelector('.filter-bar[data-filter-target="events"]');

        // Default to Upcoming when upcoming events exist, otherwise show All so visitors never see an empty screen
        let activeTab = upcomingCount > 0 ? 'upcoming' : 'all';

        const paint = (tab) => {
            let list = published.slice();
            if (tab === 'upcoming') {
                list = list.filter(e => new Date(e.date) >= now).sort((a, b) => new Date(a.date) - new Date(b.date));
            } else if (tab === 'past') {
                list = list.filter(e => new Date(e.date) < now).sort((a, b) => new Date(b.date) - new Date(a.date));
            } else {
                list.sort((a, b) => {
                    const aUp = new Date(a.date) >= now;
                    const bUp = new Date(b.date) >= now;
                    if (aUp && !bUp) return -1;
                    if (!aUp && bUp) return 1;
                    return aUp ? new Date(a.date) - new Date(b.date) : new Date(b.date) - new Date(a.date);
                });
            }

            if (options.limit) list = list.slice(0, options.limit);

            if (!list.length) {
                container.innerHTML = `
                    <div class="no-events">
                        <p>No ${tab === 'upcoming' ? 'upcoming' : 'matching'} events scheduled at this moment.</p>
                    </div>
                `;
                return;
            }

            container.innerHTML = list.map(event => {
                const dateObj = new Date(event.date);
                const isUpcoming = dateObj >= now;
                const day = Number.isNaN(dateObj.getTime()) ? '—' : dateObj.getDate();
                const month = Number.isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleString('en-US', { month: 'short' });
                const year = Number.isNaN(dateObj.getTime()) ? '' : dateObj.getFullYear();

                const actionHTML = isUpcoming && event.registrationLink
                    ? `<a href="${escapeHTML(event.registrationLink)}" class="btn btn-primary btn-small">Register to Join <i data-lucide="arrow-right" aria-hidden="true"></i></a>`
                    : !isUpcoming
                        ? `<a href="contact.html" class="btn btn-outline-dark btn-small">Inquire About Future Sessions</a>`
                        : '';

                return `
                    <article class="event-card reveal${isUpcoming ? '' : ' event-card--past'}">
                        <div class="event-date-badge">
                            <span class="event-day">${day}</span>
                            <span class="event-month">${escapeHTML(month)}</span>
                            <span class="event-year">${escapeHTML(year)}</span>
                        </div>
                        <div class="event-media">
                            <img src="${escapeHTML(event.image || 'images/about-team.png')}" alt="${escapeHTML(event.title)}" loading="lazy">
                        </div>
                        <div class="event-content">
                            <span class="event-status-badge ${isUpcoming ? 'event-status-badge--upcoming' : 'event-status-badge--past'}">
                                ${isUpcoming ? 'Upcoming Event' : 'Past Event'}
                            </span>
                            <h3 class="event-title">${escapeHTML(event.title)}</h3>
                            <div class="event-meta">
                                <span><i data-lucide="clock" aria-hidden="true"></i> ${escapeHTML(formatEventTime(event.time))}</span>
                                <span><i data-lucide="map-pin" aria-hidden="true"></i> ${escapeHTML(event.location)}</span>
                            </div>
                            <p class="event-description">${escapeHTML(event.description)}</p>
                            ${actionHTML ? `<div class="event-actions">${actionHTML}</div>` : ''}
                        </div>
                    </article>
                `;
            }).join('');

            postRenderEnhance(container);
        };

        if (filterBar) {
            filterBar.querySelectorAll('.filter-pill').forEach(btn => {
                const filter = btn.getAttribute('data-filter');
                btn.classList.toggle('active', filter === activeTab);
                btn.addEventListener('click', () => {
                    filterBar.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    activeTab = filter || 'all';
                    paint(activeTab);
                });
            });
        }

        paint(activeTab);
    }

    /* ------------------------------------------
       Auto-Initialization
    ------------------------------------------ */
    document.addEventListener('DOMContentLoaded', async () => {
        await applySiteConfig();

        if (document.querySelector('.news-grid')) {
            await renderNews();
        }
        if (document.querySelector('.projects-grid')) {
            await renderProjects();
        }
        if (document.getElementById('eventsContainer')) {
            await renderEvents('eventsContainer');
        }
    });

    window.SOTEContent = {
        fetchContent,
        applySiteConfig,
        renderNews,
        renderProjects,
        renderEvents
    };
})();
