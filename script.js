/* ==========================================================================
   Химия SS14 · поведение страницы
   --------------------------------------------------------------------------
   Оглавление
     1. Сохранённые настройки   тема и режим применяются сразу, до отрисовки
     2. Тема                    кнопка с солнцем/луной
     3. Режим                   кнопка MODE (экспериментальный режим)
     4. Категории               режим фильтра (скрыть лишнее) или переход (скролл)
     5. Кладка карточек         Masonry: карточки встают в колонки без пустот
     6. Поиск                   фильтр по названию, категории и реагентам
     7. Зимний режим и снег     оформление и анимация снежинок на canvas
   Подключён в <head>, поэтому пункт 1 выполняется до появления страницы.
   ========================================================================== */
(function () {
    'use strict';

    var root = document.documentElement;

    /* ---------- localStorage с понятным сообщением, если он недоступен ---------- */
    var store = {
        get: function (key) {
            try { return localStorage.getItem(key); }
            catch (e) { console.warn('Не удалось прочитать настройку «' + key + '» (localStorage недоступен):', e.message); return null; }
        },
        set: function (key, value) {
            try { localStorage.setItem(key, value); }
            catch (e) { console.warn('Не удалось сохранить настройку «' + key + '» (localStorage недоступен):', e.message); }
        }
    };


        /* ==========================================================================
       1. СОХРАНЁННЫЕ НАСТРОЙКИ
       ========================================================================== */
    root.setAttribute('data-theme', store.get('theme') || 'dark');
    root.classList.toggle('exp-mode', store.get('experiment') !== 'false');
    root.classList.toggle('winter-mode', store.get('winter') !== 'false');
    root.classList.toggle('snow-mode', store.get('snow') !== 'false');

    document.addEventListener('DOMContentLoaded', init);


    function init() {
        var themeButton = document.getElementById('theme-toggle');
        var expButton = document.getElementById('exp-toggle');
        if (!themeButton || !expButton) {
            console.error('Не найдены кнопки #theme-toggle или #exp-toggle: страница собрана неверно.');
            return;
        }

        /* ======================================================================
        2. ТЕМА
           ====================================================================== */
        function updateThemeButton(theme) {
            themeButton.textContent = theme === 'dark' ? '☀️' : '🌙';
            themeButton.title = theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему';
            themeButton.setAttribute('aria-label', themeButton.title);
        }
        updateThemeButton(root.getAttribute('data-theme'));

        themeButton.addEventListener('click', function () {
            var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            store.set('theme', next);
            updateThemeButton(next);
            setTimeout(layoutMasonry, 50);
        });


        /* ======================================================================
        3. РЕЖИМ (MODE)
        Цвета реагентов считаются в CSS (style.css, раздел 15), здесь только
        переключатель класса.
           ====================================================================== */
        function updateExpButton(isExp) {
            expButton.textContent = 'MODE';
            expButton.setAttribute('aria-pressed', isExp ? 'true' : 'false');
            expButton.title = isExp ? 'Экспериментальный режим: включён' : 'Экспериментальный режим: выключен';
        }
        updateExpButton(root.classList.contains('exp-mode'));

        expButton.addEventListener('click', function () {
            var isExp = root.classList.toggle('exp-mode');
            store.set('experiment', isExp);
            updateExpButton(isExp);
            setTimeout(layoutMasonry, 50);   // плашки реагентов меняют высоту карточек
        });


        /* ======================================================================
        4. КАТЕГОРИИ И СЕКЦИИ
        Режим 1 (filter): показывает только выбранные категории.
        Режим 2 (scroll): ничего не скрывает, плавно прокручивает к категории.
           ====================================================================== */
        var catModeButton = document.getElementById('cat-mode-toggle');
        var catButtons = document.querySelectorAll('.cat-btn');
        var catMode = store.get('catMode') || 'filter';
        var selectedCats = [];

        var sections = [];
        document.querySelectorAll('.category-header').forEach(function (header) {
            var blockElements = [header];
            var next = header.nextElementSibling;

            while (next && !next.classList.contains('category-header')) {
                blockElements.push(next);
                if (next.classList.contains('grid-container')) {
                    sections.push({
                        id: header.id,
                        title: header.textContent.trim().toLowerCase(),
                        elements: blockElements,
                        cards: next.querySelectorAll('.card')
                    });
                    break;
                }
                next = next.nextElementSibling;
            }
        });

        function updateCatModeButton() {
            if (!catModeButton) return;
            if (catMode === 'filter') {
                catModeButton.textContent = 'Клик: Фильтр';
                catModeButton.title = 'Режим 1: скрывает все категории, кроме выбранных (нажмите для переключения на переход)';
            } else {
                catModeButton.textContent = 'Клик: Переход';
                catModeButton.title = 'Режим 2: ничего не скрывает, прокручивает к категории (нажмите для переключения на фильтр)';
            }
        }
        updateCatModeButton();

        if (catModeButton) {
            catModeButton.addEventListener('click', function () {
                catMode = (catMode === 'filter') ? 'scroll' : 'filter';
                store.set('catMode', catMode);

                if (catMode === 'scroll') {
                    selectedCats = [];
                    catButtons.forEach(function (btn) { btn.classList.remove('is-active'); });
                }

                updateCatModeButton();
                applyFilters();
            });
        }

        catButtons.forEach(function (button) {
            button.addEventListener('click', function () {
                var targetId = button.dataset.target;

                if (catMode === 'scroll') {
                    var target = document.getElementById(targetId);
                    if (!target) {
                        console.error('Кнопка категории ведёт на несуществующий блок: #' + targetId);
                        return;
                    }
                    if (target.hidden && searchInput) {
                        searchInput.value = '';
                        applyFilters();
                    }
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return;
                }

                var index = selectedCats.indexOf(targetId);
                if (index === -1) {
                    selectedCats.push(targetId);
                    button.classList.add('is-active');
                } else {
                    selectedCats.splice(index, 1);
                    button.classList.remove('is-active');
                }
                applyFilters();
            });
        });


        /* ======================================================================
        5. КЛАДКА КАРТОЧЕК
        Сетка с автовысотой строки 1px: каждая карточка занимает столько строк,
        сколько нужно её высоте. Для 1 колонки или 3 карточек кладка не нужна.
           ====================================================================== */
        function layoutMasonry() {
            document.querySelectorAll('.grid-container').forEach(function (grid) {
                var cards = grid.querySelectorAll('.card');
                if (cards.length === 0) return;

                var visibleCards = [];
                cards.forEach(function (card) {
                    if (card.style.display !== 'none') {
                        visibleCards.push(card);
                    }
                });

                var columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
                if (columns <= 1 || visibleCards.length <= 3) {
                    grid.style.gridAutoRows = 'auto';
                    cards.forEach(function (card) { card.style.gridRowEnd = 'auto'; });
                    return;
                }

                grid.style.gridAutoRows = '1px';
                visibleCards.forEach(function (card) { card.style.gridRowEnd = 'auto'; });   // сброс перед замером

                var gap = parseInt(getComputedStyle(grid).rowGap || getComputedStyle(grid).gap, 10) || 16;
                visibleCards.forEach(function (card) {
                    var height = card.getBoundingClientRect().height;
                    card.style.gridRowEnd = 'span ' + Math.ceil((height + gap) / (1 + gap));
                });
            });
        }

        window.addEventListener('load', layoutMasonry);
        window.addEventListener('resize', function () {
            clearTimeout(window.masonryTimeout);
            window.masonryTimeout = setTimeout(layoutMasonry, 100);
        });
        layoutMasonry();


        /* ======================================================================
        6. ПОИСК И ФИЛЬТРАЦИЯ
        Поиск проверяет и текст карточки, и название категории, несмотря на
        выбранные кнопки категорий. Когда строка поиска пуста, действует режим
        категорий.
           ====================================================================== */
        var searchInput = document.getElementById('search-input');
        var searchClear = document.getElementById('search-clear');
        var searchEmpty = document.getElementById('search-empty');

        function applyFilters() {
            var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
            var totalVisible = 0;

            if (searchClear) {
                searchClear.hidden = (query === '');
            }

            sections.forEach(function (section) {
                var categoryAllowed = true;
                if (query === '' && catMode === 'filter' && selectedCats.length > 0) {
                    categoryAllowed = (selectedCats.indexOf(section.id) !== -1);
                }

                var categoryMatchesQuery = (query !== '' && section.title.indexOf(query) !== -1);
                var visibleInSection = 0;

                section.cards.forEach(function (card) {
                    var isMatch = false;
                    if (categoryAllowed) {
                        if (query === '' || categoryMatchesQuery) {
                            isMatch = true;
                        } else {
                            isMatch = (card.textContent.toLowerCase().indexOf(query) !== -1);
                        }
                    }
                    card.style.display = isMatch ? '' : 'none';
                    if (isMatch) {
                        visibleInSection += 1;
                    }
                });

                var hideSection = (visibleInSection === 0);
                section.elements.forEach(function (el) {
                    el.hidden = hideSection;
                });

                totalVisible += visibleInSection;
            });

            if (searchEmpty) {
                searchEmpty.hidden = (totalVisible > 0);
            }

            layoutMasonry();
        }

        if (!searchInput) {
            console.warn('Не найдено поле поиска #search-input.');
        } else {
            searchInput.addEventListener('input', applyFilters);
            searchInput.addEventListener('keydown', function (event) {
                if (event.key === 'Escape') {
                    searchInput.value = '';
                    applyFilters();
                }
            });
        }

        if (searchClear && searchInput) {
            searchClear.addEventListener('click', function () {
                searchInput.value = '';
                applyFilters();
                searchInput.focus();
            });
        }


        /* ======================================================================
        7. ЗИМНИЙ РЕЖИМ И СНЕГ
        Зимняя тема и падающий снег включаются двумя отдельными кнопками.
           ====================================================================== */
        var winterButton = document.getElementById('winter-toggle');
        var snowButton = document.getElementById('snow-toggle');
        var snowCanvas = document.getElementById('snow-canvas');

        function updateWinterButton(isWinter) {
            if (!winterButton) return;
            winterButton.setAttribute('aria-pressed', isWinter ? 'true' : 'false');
            winterButton.title = isWinter ? 'Зимнее настроение: включено' : 'Зимнее настроение: выключено';
        }
        updateWinterButton(root.classList.contains('winter-mode'));

        if (winterButton) {
            winterButton.addEventListener('click', function () {
                var isWinter = root.classList.toggle('winter-mode');
                store.set('winter', isWinter);
                updateWinterButton(isWinter);

                if (isWinter && !root.classList.contains('snow-mode')) {
                    root.classList.add('snow-mode');
                    store.set('snow', true);
                    updateSnowButton(true);
                    startSnow();
                }
            });
        }

        var snowFrameId = null;
        var flakes = [];
        var snowCtx = (snowCanvas && snowCanvas.getContext) ? snowCanvas.getContext('2d') : null;

        function resizeSnow() {
            if (!snowCanvas) return;
            snowCanvas.width = window.innerWidth;
            snowCanvas.height = window.innerHeight;
        }

        function createFlakes() {
            flakes = [];
            for (var i = 0; i < 45; i++) {
                flakes.push({
                    x: Math.random() * snowCanvas.width,
                    y: Math.random() * snowCanvas.height,
                    r: 1.5 + Math.random() * 2.5,
                    speed: 0.6 + Math.random() * 1.2,
                    drift: 0.3 + Math.random() * 0.5
                });
            }
        }

        function drawSnow() {
            if (!snowCtx || !snowCanvas) return;

            snowCtx.clearRect(0, 0, snowCanvas.width, snowCanvas.height);
            var isLight = root.getAttribute('data-theme') === 'light';
            snowCtx.fillStyle = isLight ? 'rgba(96, 165, 250, 0.55)' : 'rgba(255, 255, 255, 0.72)';

            for (var i = 0; i < flakes.length; i++) {
                var f = flakes[i];
                f.y += f.speed;
                f.x += Math.sin(f.y * 0.015) * f.drift;

                if (f.y > snowCanvas.height + 5) {
                    f.y = -5;
                    f.x = Math.random() * snowCanvas.width;
                }
                if (f.x > snowCanvas.width + 5) f.x = -5;
                if (f.x < -5) f.x = snowCanvas.width + 5;

                snowCtx.beginPath();
                snowCtx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                snowCtx.fill();
            }

            snowFrameId = requestAnimationFrame(drawSnow);
        }

        function startSnow() {
            if (!snowCanvas || !snowCtx) return;
            snowCanvas.hidden = false;
            resizeSnow();
            if (flakes.length === 0) {
                createFlakes();
            }
            if (!snowFrameId) {
                drawSnow();
            }
        }

        function stopSnow() {
            if (snowFrameId) {
                cancelAnimationFrame(snowFrameId);
                snowFrameId = null;
            }
            if (snowCanvas) {
                snowCanvas.hidden = true;
            }
        }

        function updateSnowButton(isSnow) {
            if (!snowButton) return;
            snowButton.setAttribute('aria-pressed', isSnow ? 'true' : 'false');
            snowButton.title = isSnow ? 'Падающий снег: включён' : 'Падающий снег: выключен';
        }
        updateSnowButton(root.classList.contains('snow-mode'));

        if (root.classList.contains('snow-mode')) {
            startSnow();
        }

        if (snowButton) {
            snowButton.addEventListener('click', function () {
                var isSnow = root.classList.toggle('snow-mode');
                store.set('snow', isSnow);
                updateSnowButton(isSnow);
                if (isSnow) {
                    startSnow();
                } else {
                    stopSnow();
                }
            });
        }

        window.addEventListener('resize', function () {
            if (snowCanvas && !snowCanvas.hidden) {
                resizeSnow();
            }
        });
    }
})();
