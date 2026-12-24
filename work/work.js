/* Work page: project and tech stack filters, and project detail popup.
   Without JavaScript every project's details are simply shown on the page. */
(function () {
    var featured = document.getElementById('work-featured');
    var featuredGrid = featured.querySelector('.work-grid');
    var featuredCards = Array.prototype.slice.call(featuredGrid.children);
    var segments = Array.prototype.slice.call(document.querySelectorAll('[data-segment]'));
    var cards = Array.prototype.slice.call(document.querySelectorAll('.work-card'));
    var filter = document.querySelector('.work-filter');
    var status = document.querySelector('.work-status');
    var selects = { field: document.getElementById('work-field'), tech: document.getElementById('work-tech') };

    /* ── Filters: project field and tech stack ── */

    function matches(card, field, tech) {
        return (!field || card.getAttribute('data-field') === field) &&
            (!tech || card.getAttribute('data-tech').split(' ').indexOf(tech) > -1);
    }

    function count(field, tech) {
        return cards.filter(function (card) { return matches(card, field, tech); }).length;
    }

    // Each list shows how many projects a choice would leave, given the other list.
    function updateOptions(field, tech) {
        Object.keys(selects).forEach(function (name) {
            Array.prototype.forEach.call(selects[name].options, function (option) {
                var label = option.getAttribute('data-label') || option.text;
                var n = name === 'field' ? count(option.value, tech) : count(field, option.value);
                option.setAttribute('data-label', label);
                option.text = label + ' (' + n + ')';
                option.disabled = n === 0 && option.value !== '';
            });
        });
    }

    // While a filter is on, featured projects sit in their own field with the rest.
    function applyFilters() {
        var field = selects.field.value;
        var tech = selects.tech.value;
        var active = !!(field || tech);
        var firstShown = false;

        featuredCards.forEach(function (card) { featuredGrid.appendChild(card); });
        featuredGrid.hidden = active;
        featured.classList.toggle('is-filter-only', active);
        cards.forEach(function (card) { card.hidden = !matches(card, field, tech); });

        segments.forEach(function (section) {
            var grid = section.querySelector('.work-grid');
            if (active) {
                featuredCards.filter(function (card) {
                    return card.getAttribute('data-field') === section.getAttribute('data-segment');
                }).reverse().forEach(function (card) {
                    grid.insertBefore(card, grid.firstChild);
                });
            }
            var shown = grid.querySelectorAll('.work-card:not([hidden])').length;
            section.hidden = !shown;
            section.classList.toggle('is-first-result', active && !!shown && !firstShown);
            firstShown = firstShown || !!shown;
            grid.classList.toggle('cols-3', shown % 2 === 1);
        });

        updateOptions(field, tech);
        var total = count(field, tech);
        status.textContent = total + (total === 1 ? ' project shown' : ' projects shown');
    }

    function readUrl() {
        var params = new URLSearchParams(location.search);
        Object.keys(selects).forEach(function (name) {
            var value = params.get(name) || '';
            selects[name].value = value;
            if (selects[name].selectedIndex < 0) selects[name].value = '';
        });
        if (!count(selects.field.value, selects.tech.value)) selects.tech.value = '';
    }

    Object.keys(selects).forEach(function (name) {
        selects[name].addEventListener('change', function () {
            applyFilters();
            var params = new URLSearchParams();
            Object.keys(selects).forEach(function (key) {
                if (selects[key].value) params.set(key, selects[key].value);
            });
            history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : ''));
        });
    });

    readUrl();
    applyFilters();
    filter.hidden = false;

    /* ── Detail popup ── */

    var dialog = document.getElementById('work-dialog');
    if (!dialog.showModal) return;

    var scroller = dialog.querySelector('.work-dialog-scroll');
    var parts = {
        kind: dialog.querySelector('.work-kind'),
        title: document.getElementById('work-dialog-title'),
        lead: dialog.querySelector('.work-dialog-lead'),
        media: dialog.querySelector('.work-dialog-media'),
        body: dialog.querySelector('.work-dialog-body')
    };

    function cardFromHash() {
        var id = decodeURIComponent(location.hash.slice(1));
        var card = id && document.getElementById(id);
        return card && card.classList.contains('work-card') ? card : null;
    }

    function show(card) {
        var media = card.querySelector('.work-media').firstElementChild.cloneNode(true);
        media.removeAttribute('loading');
        parts.kind.textContent = card.querySelector('.work-kind').textContent;
        parts.title.textContent = card.querySelector('.portfolio-name').textContent;
        parts.lead.textContent = card.querySelector('.portfolio-desc').textContent;
        parts.media.replaceChildren(media);
        parts.body.replaceChildren.apply(parts.body, Array.prototype.map.call(
            card.querySelector('.work-detail').children,
            function (el) { return el.cloneNode(true); }
        ));
        if (!dialog.open) {
            // Keep the page from shifting sideways when its scrollbar goes away.
            var root = document.documentElement;
            root.style.paddingRight = (window.innerWidth - root.clientWidth) + 'px';
            root.classList.add('work-dialog-open');
            dialog.showModal();
        }
        scroller.scrollTop = 0;
    }

    // The address bar is the single source of truth, so Back closes the popup and links can be shared.
    var leaving = false; // a history.back() started by closing the popup is still in progress
    var next = null;     // project to open once it has finished

    function openProject(hash) {
        var replace = history.state && history.state.fromCard; // one step per popup, so Back never reopens an older one
        history[replace ? 'replaceState' : 'pushState']({ fromCard: true }, '', hash);
        sync();
    }

    function sync() {
        var card = cardFromHash();
        if (card) show(card);
        else if (dialog.open) dialog.close();
    }

    document.addEventListener('click', function (e) {
        var link = e.target.closest('.work-open');
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        if (leaving) next = link.getAttribute('href');
        else openProject(link.getAttribute('href'));
    });

    dialog.addEventListener('close', function () {
        if (dialog.open || leaving) return; // another project was opened straight away
        document.documentElement.classList.remove('work-dialog-open');
        document.documentElement.style.paddingRight = '';
        if (!cardFromHash()) return;
        if (history.state && history.state.fromCard) {
            leaving = true;
            history.back();
        } else {
            history.replaceState(null, '', location.pathname + location.search);
        }
    });

    dialog.querySelector('.work-close').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });

    window.addEventListener('popstate', function () {
        leaving = false;
        var hash = next;
        next = null;
        if (hash) openProject(hash);
        else sync();
    });
    window.addEventListener('hashchange', sync);
    sync();
})();
