/* ============================================
   SOTE Ghana - Soldiers of the Environment
   Main UI, Navigation, Motion & Modal Scripts
   ============================================ */

(function () {
    'use strict';

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastFocusedElement = null;
    let revealObserver = null;

    /* ------------------------------------------
       Lucide Icons Helper
    ------------------------------------------ */
    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }
    }

    /* ------------------------------------------
       Navbar Scroll State & Progress Hairline
    ------------------------------------------ */
    function initNavbar() {
        const navbar = document.querySelector('.navbar');
        if (!navbar) return;

        const isSolid = navbar.classList.contains('navbar--solid');
        let progressBar = navbar.querySelector('.scroll-progress');
        if (!progressBar) {
            progressBar = document.createElement('div');
            progressBar.className = 'scroll-progress';
            progressBar.setAttribute('aria-hidden', 'true');
            navbar.appendChild(progressBar);
        }

        let ticking = false;
        const update = () => {
            const scrollY = window.scrollY || window.pageYOffset;
            if (!isSolid) {
                navbar.classList.toggle('scrolled', scrollY > 40);
            }

            const docHeight = document.documentElement.scrollHeight - window.innerHeight;
            const progress = docHeight > 0 ? Math.min(Math.max(scrollY / docHeight, 0), 1) : 0;
            progressBar.style.transform = `scaleX(${progress})`;
            ticking = false;
        };

        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });

        window.addEventListener('resize', () => {
            if (!ticking) {
                requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });

        update();
    }

    /* ------------------------------------------
       Active Navigation Highlight
    ------------------------------------------ */
    function setActiveNavLink() {
        const path = window.location.pathname.split('/').pop() || 'index.html';
        const currentPage = path === '' ? 'index.html' : path;

        document.querySelectorAll('.nav-link, .nav-drawer-link').forEach(link => {
            const href = link.getAttribute('href');
            if (!href) return;
            const isMatch = href === currentPage;
            link.classList.toggle('active', isMatch);
            if (isMatch) {
                link.setAttribute('aria-current', 'page');
            } else {
                link.removeAttribute('aria-current');
            }
        });
    }

    /* ------------------------------------------
       Accessible Mobile Slide-Over Drawer
    ------------------------------------------ */
    function initMobileMenu() {
        const toggle = document.querySelector('.nav-toggle');
        const drawer = document.querySelector('.nav-drawer');
        const backdrop = document.querySelector('.mobile-backdrop');
        const closeBtn = document.querySelector('.nav-drawer-close');

        if (!toggle || !drawer) return;

        const openDrawer = () => {
            lastFocusedElement = document.activeElement;
            drawer.classList.add('active');
            drawer.setAttribute('aria-hidden', 'false');
            if (backdrop) backdrop.classList.add('active');
            toggle.setAttribute('aria-expanded', 'true');
            document.body.classList.add('menu-open');
            setTimeout(() => {
                if (closeBtn) closeBtn.focus();
            }, 60);
        };

        const closeDrawer = () => {
            if (!drawer.classList.contains('active')) return;
            drawer.classList.remove('active');
            drawer.setAttribute('aria-hidden', 'true');
            if (backdrop) backdrop.classList.remove('active');
            toggle.setAttribute('aria-expanded', 'false');
            document.body.classList.remove('menu-open');
            if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
                lastFocusedElement.focus();
            }
        };

        toggle.addEventListener('click', () => {
            if (drawer.classList.contains('active')) {
                closeDrawer();
            } else {
                openDrawer();
            }
        });

        if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
        if (backdrop) backdrop.addEventListener('click', closeDrawer);

        drawer.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', closeDrawer);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && drawer.classList.contains('active')) {
                closeDrawer();
            }
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth > 992 && drawer.classList.contains('active')) {
                closeDrawer();
            }
        }, { passive: true });
    }

    /* ------------------------------------------
       IntersectionObserver Scroll Reveals + Stagger
    ------------------------------------------ */
    function getRevealObserver() {
        if (revealObserver) return revealObserver;

        revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active', 'revealed');
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.08,
            rootMargin: '0px 0px -36px 0px'
        });

        return revealObserver;
    }

    function observeReveals(scope = document) {
        const targets = scope.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale, .image-reveal');
        if (!targets.length) return;

        if (prefersReducedMotion || !('IntersectionObserver' in window)) {
            targets.forEach(el => el.classList.add('active', 'revealed'));
            return;
        }

        const staggerSelectors = '.pillars-grid, .projects-grid, .news-grid, .objectives-grid, .values-grid, .events-container, .support-grid, .approach-timeline';
        scope.querySelectorAll(staggerSelectors).forEach(group => {
            const items = group.querySelectorAll(':scope > .reveal, :scope > .reveal-scale');
            items.forEach((item, index) => {
                const delay = Math.min(index % 4, 3) * 75;
                item.style.setProperty('--reveal-delay', `${delay}ms`);
            });
        });

        const observer = getRevealObserver();
        targets.forEach(el => {
            if (el.classList.contains('active') || el.classList.contains('revealed')) return;
            observer.observe(el);
        });
    }

    /* ------------------------------------------
       Gentle GPU Parallax (Desktop Only)
    ------------------------------------------ */
    function initParallax() {
        if (prefersReducedMotion) return;
        const elements = document.querySelectorAll('[data-parallax]');
        if (!elements.length) return;

        let ticking = false;
        const update = () => {
            if (window.innerWidth < 768) {
                elements.forEach(el => {
                    el.style.transform = 'translate3d(0, 0, 0)';
                });
                ticking = false;
                return;
            }

            const scrollY = window.scrollY || window.pageYOffset;
            elements.forEach(el => {
                const speed = parseFloat(el.getAttribute('data-parallax')) || 0.14;
                const offset = Math.min(scrollY * speed, 140);
                el.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
            });
            ticking = false;
        };

        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });

        window.addEventListener('resize', () => {
            if (!ticking) {
                requestAnimationFrame(update);
                ticking = true;
            }
        }, { passive: true });
    }

    /* ------------------------------------------
       Sticky Section Jump Nav Scroll-Spy
    ------------------------------------------ */
    function initSectionJumpNav() {
        const nav = document.querySelector('.section-jumpnav');
        if (!nav) return;

        const links = Array.from(nav.querySelectorAll('.jumpnav-link[href^="#"]'));
        const sections = links
            .map(link => document.querySelector(link.getAttribute('href')))
            .filter(Boolean);

        if (!sections.length) return;

        const setActive = (id) => {
            links.forEach(link => {
                const active = link.getAttribute('href') === `#${id}`;
                link.classList.toggle('active', active);
            });
        };

        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        setActive(entry.target.id);
                    }
                });
            }, {
                rootMargin: '-28% 0px -58% 0px',
                threshold: 0
            });

            sections.forEach(section => observer.observe(section));
        }

        links.forEach(link => {
            link.addEventListener('click', () => {
                const targetId = link.getAttribute('href').slice(1);
                setActive(targetId);
            });
        });
    }

    /* ------------------------------------------
       Smooth Anchor Scrolling
    ------------------------------------------ */
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                const href = this.getAttribute('href');
                if (!href || href === '#') return;
                const target = document.querySelector(href);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
                }
            });
        });
    }

    /* ------------------------------------------
       Stat Count-Up Animation (EaseOutExpo)
    ------------------------------------------ */
    function animateValue(element, start, end, duration, suffix) {
        if (prefersReducedMotion) {
            element.textContent = end.toLocaleString() + suffix;
            return;
        }

        let startTime = null;
        const step = (currentTime) => {
            if (!startTime) startTime = currentTime;
            const rawProgress = Math.min((currentTime - startTime) / duration, 1);
            const eased = rawProgress === 1 ? 1 : 1 - Math.pow(2, -10 * rawProgress);
            const value = Math.floor(eased * (end - start) + start);
            element.textContent = value.toLocaleString() + suffix;

            if (rawProgress < 1) {
                requestAnimationFrame(step);
            } else {
                element.textContent = end.toLocaleString() + suffix;
            }
        };

        requestAnimationFrame(step);
    }

    function initCountUp(scope = document) {
        const stats = scope.querySelectorAll('.stat-number[data-value]');
        if (!stats.length) return;

        const runCounter = (el) => {
            if (el.dataset.counted === 'true') return;
            const rawVal = parseInt(el.getAttribute('data-value'), 10);
            if (Number.isNaN(rawVal)) return;
            el.dataset.counted = 'true';
            const suffix = el.getAttribute('data-suffix') || el.textContent.replace(/[0-9,.\s]/g, '');
            animateValue(el, 0, rawVal, 1600, suffix);
        };

        if (!('IntersectionObserver' in window) || prefersReducedMotion) {
            stats.forEach(runCounter);
            return;
        }

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    runCounter(entry.target);
                    obs.unobserve(entry.target);
                }
            });
        }, { threshold: 0.35 });

        stats.forEach(stat => {
            if (stat.dataset.counted !== 'true') {
                observer.observe(stat);
            }
        });
    }

    /* ------------------------------------------
       Contact Form Validation & Feedback
    ------------------------------------------ */
    function isValidEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function showError(input, message) {
        input.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        const error = document.createElement('span');
        error.className = 'form-error';
        error.textContent = message;
        input.parentNode.appendChild(error);
    }

    function removeError(input) {
        input.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
        const error = input.parentNode.querySelector('.form-error');
        if (error) error.remove();
    }

    function initContactForm() {
        const form = document.querySelector('.contact-form');
        if (!form) return;

        const feedback = form.querySelector('.form-feedback');

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            const inputs = form.querySelectorAll('.form-input, .form-textarea');
            let isValid = true;
            let firstInvalid = null;

            inputs.forEach(input => {
                removeError(input);
                if (input.hasAttribute('required') && !input.value.trim()) {
                    showError(input, 'This field is required.');
                    isValid = false;
                    if (!firstInvalid) firstInvalid = input;
                } else if (input.type === 'email' && input.value.trim() && !isValidEmail(input.value.trim())) {
                    showError(input, 'Please enter a valid email address.');
                    isValid = false;
                    if (!firstInvalid) firstInvalid = input;
                }
            });

            if (!isValid) {
                if (firstInvalid) firstInvalid.focus();
                return;
            }

            const btn = form.querySelector('button[type="submit"]');
            if (btn) {
                const originalHTML = btn.innerHTML;
                btn.disabled = true;
                btn.innerHTML = '<i data-lucide="check" aria-hidden="true"></i> Message Received';
                refreshIcons();

                setTimeout(() => {
                    btn.disabled = false;
                    btn.innerHTML = originalHTML;
                    refreshIcons();
                }, 4000);
            }

            if (feedback) {
                feedback.classList.add('is-visible');
                refreshIcons();
            }

            form.reset();
        });

        form.querySelectorAll('.form-input, .form-textarea').forEach(input => {
            input.addEventListener('input', () => removeError(input));
        });
    }

    /* ------------------------------------------
       Newsletter Form Handling
    ------------------------------------------ */
    function initNewsletterForms() {
        document.querySelectorAll('.newsletter-form').forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const input = form.querySelector('.newsletter-input');
                let feedback = form.parentNode.querySelector('.newsletter-feedback');
                if (!feedback) {
                    feedback = document.createElement('p');
                    feedback.className = 'newsletter-feedback';
                    feedback.setAttribute('role', 'status');
                    feedback.setAttribute('aria-live', 'polite');
                    form.insertAdjacentElement('afterend', feedback);
                }

                const email = input ? input.value.trim() : '';
                if (!email || !isValidEmail(email)) {
                    feedback.classList.add('is-error');
                    feedback.textContent = 'Please enter a valid email address.';
                    if (input) input.focus();
                    return;
                }

                feedback.classList.remove('is-error');
                feedback.textContent = 'Thank you for subscribing to SOTE Ghana updates.';
                form.reset();
            });
        });
    }

    /* ------------------------------------------
       Reusable Accessible Modal System
    ------------------------------------------ */
    let modalEl = null;

    function ensureModal() {
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.className = 'sote-modal';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.setAttribute('aria-hidden', 'true');
        modalEl.innerHTML = `
            <div class="sote-modal-backdrop" data-modal-close></div>
            <div class="sote-modal-dialog" role="document">
                <button type="button" class="sote-modal-close" aria-label="Close modal" data-modal-close>
                    <i data-lucide="x" aria-hidden="true"></i>
                </button>
                <div class="sote-modal-scroll" id="soteModalContent"></div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl.querySelectorAll('[data-modal-close]').forEach(el => {
            el.addEventListener('click', closeModal);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && modalEl.classList.contains('active')) {
                closeModal();
            }
        });

        return modalEl;
    }

    function openModal(htmlContent, ariaLabel) {
        const modal = ensureModal();
        const container = modal.querySelector('#soteModalContent');
        lastFocusedElement = document.activeElement;

        if (ariaLabel) {
            modal.setAttribute('aria-label', ariaLabel);
        }
        container.innerHTML = htmlContent;
        container.scrollTop = 0;

        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('modal-open');
        refreshIcons();

        const closeBtn = modal.querySelector('.sote-modal-close');
        setTimeout(() => {
            if (closeBtn) closeBtn.focus();
        }, 60);
    }

    function closeModal() {
        if (!modalEl || !modalEl.classList.contains('active')) return;
        modalEl.classList.remove('active');
        modalEl.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('modal-open');

        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
        }
    }

    /* ------------------------------------------
       Google Analytics Consent
    ------------------------------------------ */
    function initAnalyticsConsent() {
        const measurementId = 'G-K087QC76QM';
        const storageKey = 'sote_analytics_consent';
        let consentChoice = null;
        let analyticsLoaded = false;

        const banner = document.createElement('section');
        banner.className = 'analytics-consent';
        banner.id = 'analytics-consent';
        banner.setAttribute('role', 'region');
        banner.setAttribute('aria-label', 'Analytics privacy choices');
        banner.innerHTML = `
            <div class="analytics-consent__copy">
                <p class="analytics-consent__title">Your privacy choices</p>
                <p>We use Google Analytics to understand how visitors use this website. Analytics loads only if you accept. You can change your choice anytime.</p>
            </div>
            <div class="analytics-consent__actions">
                <button type="button" class="analytics-consent__button analytics-consent__button--accept" data-analytics-consent="accept">Accept analytics</button>
                <button type="button" class="analytics-consent__button" data-analytics-consent="reject">Decline</button>
            </div>
        `;

        const settingsButton = document.createElement('button');
        settingsButton.type = 'button';
        settingsButton.className = 'analytics-settings';
        settingsButton.textContent = 'Privacy choices';
        settingsButton.setAttribute('aria-controls', banner.id);
        settingsButton.hidden = true;

        document.body.append(banner, settingsButton);

        const saveConsent = (choice) => {
            try {
                window.localStorage.setItem(storageKey, choice);
            } catch (error) {
                if (error.name !== 'SecurityError' && error.name !== 'QuotaExceededError') {
                    throw error;
                }
                console.warn('Analytics consent could not be saved in this browser; the prompt may appear again.', error);
            }
        };

        const loadAnalytics = () => {
            if (analyticsLoaded) return;
            analyticsLoaded = true;

            window.dataLayer = window.dataLayer || [];
            window.gtag = function () {
                window.dataLayer.push(arguments);
            };
            window.gtag('consent', 'default', {
                analytics_storage: 'denied',
                ad_storage: 'denied',
                ad_user_data: 'denied',
                ad_personalization: 'denied'
            });
            window.gtag('consent', 'update', { analytics_storage: 'granted' });
            window.gtag('js', new Date());
            window.gtag('config', measurementId);

            const script = document.createElement('script');
            script.async = true;
            script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
            script.onerror = () => {
                analyticsLoaded = false;
                console.error('Google Analytics could not be loaded.');
            };
            document.head.appendChild(script);
        };

        const setConsent = (choice) => {
            consentChoice = choice;
            saveConsent(choice);
            banner.hidden = true;
            settingsButton.hidden = false;

            if (choice === 'accepted') {
                loadAnalytics();
            } else if (analyticsLoaded && typeof window.gtag === 'function') {
                window.gtag('consent', 'update', {
                    analytics_storage: 'denied',
                    ad_storage: 'denied',
                    ad_user_data: 'denied',
                    ad_personalization: 'denied'
                });
            }
        };

        banner.querySelector('[data-analytics-consent="accept"]').addEventListener('click', () => {
            setConsent('accepted');
        });
        banner.querySelector('[data-analytics-consent="reject"]').addEventListener('click', () => {
            setConsent('rejected');
        });
        settingsButton.addEventListener('click', () => {
            banner.hidden = false;
            settingsButton.hidden = true;
            banner.querySelector('[data-analytics-consent="accept"]').focus();
        });

        try {
            const savedChoice = window.localStorage.getItem(storageKey);
            if (savedChoice === 'accepted' || savedChoice === 'rejected') {
                consentChoice = savedChoice;
            }
        } catch (error) {
            if (error.name !== 'SecurityError' && error.name !== 'QuotaExceededError') {
                throw error;
            }
            console.warn('Analytics consent could not be read from this browser; the prompt will be shown.', error);
        }

        if (consentChoice === 'accepted') {
            banner.hidden = true;
            settingsButton.hidden = false;
            loadAnalytics();
        } else if (consentChoice === 'rejected') {
            banner.hidden = true;
            settingsButton.hidden = false;
        }
    }

    /* ------------------------------------------
       Expose Global Helpers
    ------------------------------------------ */
    window.SOTEUI = {
        refreshIcons,
        openModal,
        closeModal
    };

    window.SOTEMotion = {
        observeReveals,
        initCountUp
    };

    /* ------------------------------------------
       Initialize on DOM Ready
    ------------------------------------------ */
    document.addEventListener('DOMContentLoaded', () => {
        setActiveNavLink();
        initNavbar();
        initMobileMenu();
        initSmoothScroll();
        initSectionJumpNav();
        observeReveals();
        initParallax();
        initCountUp();
        initContactForm();
        initNewsletterForms();
        initAnalyticsConsent();
        refreshIcons();
    });

    // Ensure Lucide renders even if CDN script finishes slightly after DOMContentLoaded
    window.addEventListener('load', refreshIcons);
})();
