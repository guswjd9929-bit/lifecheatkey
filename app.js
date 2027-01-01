/* =========================================================
   생활치트키 — 꿀템 모음 페이지 스크립트
   · 상품 목록은 items.json 하나만 고치면 자동 반영됩니다.
   · items[].link 에 "https://link.coupang.com/..." 주소가 들어오면
     그 카드의 버튼이 "링크 곧 업데이트"(비활성) → "쿠팡에서 보기"(활성)로
     자동 전환됩니다. 그 밖의 주소는 안전하게 무시합니다.
   ========================================================= */
(() => {
  'use strict';

  var PARTNER_PREFIX = 'https://link.coupang.com/';
  var ITEMS_URL = 'items.json';

  var CLOCK_SVG =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>';
  var ARROW_SVG =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M7 17 17 7"></path><path d="M9 7h8v8"></path></svg>';

  var els = {
    banner: document.getElementById('disclosureBar'),
    chips: document.getElementById('chips'),
    grid: document.getElementById('grid'),
    listTitle: document.getElementById('listTitle'),
    updatedAt: document.getElementById('updatedAt'),
    totalCount: document.getElementById('totalCount'),
    liveStatus: document.getElementById('liveStatus')
  };

  var state = {
    data: null,
    active: 'all',
    cards: [],
    chipButtons: [],
    categories: []
  };

  /* ---------- 상단 고정 배너 높이 → 필터 칩 sticky 위치 ---------- */
  function syncBannerHeight() {
    if (!els.banner) return;
    var h = Math.round(els.banner.getBoundingClientRect().height);
    if (h > 0) {
      document.documentElement.style.setProperty('--banner-h', h + 'px');
    }
  }

  /* ---------- 유틸 ---------- */
  function safePartnerLink(link) {
    if (typeof link !== 'string') return null;
    var trimmed = link.trim();
    if (trimmed.indexOf(PARTNER_PREFIX) !== 0) return null;
    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'link.coupang.com') return null;
      return parsed.href;
    } catch (err) {
      return null;
    }
  }

  function formatDate(iso) {
    if (typeof iso !== 'string') return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
    if (!m) return iso;
    return m[1] + '.' + m[2] + '.' + m[3];
  }

  function categoryLabel(id) {
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === id) return state.categories[i].label;
    }
    return '';
  }

  function readHashCategory() {
    var raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return 'all';
    for (var i = 0; i < state.categories.length; i++) {
      if (state.categories[i].id === raw) return raw;
    }
    return 'all';
  }

  function writeHashCategory(id) {
    try {
      var next = id === 'all' ? window.location.pathname + window.location.search : '#' + id;
      window.history.replaceState(null, '', next);
    } catch (err) {
      /* file:// 등에서 막혀도 필터 동작에는 영향 없음 */
    }
  }

  /* ---------- 칩 렌더 ---------- */
  function renderChips() {
    els.chips.textContent = '';
    state.chipButtons = [];

    var items = state.data.items;
    state.categories.forEach(function (cat) {
      var count =
        cat.id === 'all'
          ? items.length
          : items.filter(function (it) {
              return it.category === cat.id;
            }).length;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.dataset.category = cat.id;
      btn.setAttribute('aria-pressed', String(cat.id === state.active));

      var label = document.createElement('span');
      label.className = 'chip-label';
      label.textContent = cat.label;

      var num = document.createElement('span');
      num.className = 'chip-count';
      num.textContent = String(count);

      btn.appendChild(label);
      btn.appendChild(num);
      els.chips.appendChild(btn);
      state.chipButtons.push(btn);
    });
  }

  /* ---------- 카드 렌더 ---------- */
  function createCta(item) {
    var href = safePartnerLink(item.link);

    if (href) {
      var a = document.createElement('a');
      a.className = 'cta cta--live';
      a.href = href;
      a.target = '_blank';
      a.rel = 'noopener noreferrer sponsored';
      a.dataset.linkState = 'live';

      var text = document.createElement('span');
      text.textContent = '쿠팡에서 보기';

      var arrow = document.createElement('span');
      arrow.className = 'cta-arrow';
      arrow.innerHTML = ARROW_SVG;

      a.appendChild(text);
      a.appendChild(arrow);
      return a;
    }

    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cta cta--soon';
    b.disabled = true;
    b.dataset.linkState = 'soon';

    var icon = document.createElement('span');
    icon.className = 'cta-icon';
    icon.innerHTML = CLOCK_SVG;

    var soon = document.createElement('span');
    soon.textContent = '링크 곧 업데이트';

    b.appendChild(icon);
    b.appendChild(soon);
    return b;
  }

  function createCard(item, index) {
    var card = document.createElement('article');
    card.className = 'card';
    card.dataset.category = item.category || '';
    card.dataset.itemId = item.id || '';
    card.style.setProperty('--i', index);

    var titleId = 'item-title-' + index;
    card.setAttribute('aria-labelledby', titleId);

    /* 헤드: 아이콘 + 카테고리 + 상품명 */
    var head = document.createElement('div');
    head.className = 'card-head';

    var icon = document.createElement('div');
    icon.className = 'icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = item.emoji || '🛍️';

    var titleWrap = document.createElement('div');
    titleWrap.className = 'card-title';

    var cat = document.createElement('p');
    cat.className = 'cat-label';
    cat.textContent = categoryLabel(item.category);

    var h3 = document.createElement('h3');
    h3.id = titleId;
    h3.textContent = item.name || '';

    titleWrap.appendChild(cat);
    titleWrap.appendChild(h3);
    head.appendChild(icon);
    head.appendChild(titleWrap);
    card.appendChild(head);

    /* 한 줄 소개 */
    if (item.summary) {
      var summary = document.createElement('p');
      summary.className = 'summary';
      summary.textContent = item.summary;
      card.appendChild(summary);
    }

    /* 한 줄 팁 */
    if (item.detail) {
      var detail = document.createElement('p');
      detail.className = 'detail';
      var tag = document.createElement('span');
      tag.className = 'detail-tag';
      tag.textContent = 'TIP';
      detail.appendChild(tag);
      detail.appendChild(document.createTextNode(item.detail));
      card.appendChild(detail);
    }

    /* 푸터: 가격대 + CTA */
    var foot = document.createElement('div');
    foot.className = 'card-foot';

    var price = document.createElement('span');
    price.className = 'price';
    var priceLabel = document.createElement('span');
    priceLabel.className = 'price-label';
    priceLabel.textContent = '대략';
    price.appendChild(priceLabel);
    price.appendChild(document.createTextNode(item.price || '가격 확인'));

    foot.appendChild(price);
    foot.appendChild(createCta(item));
    card.appendChild(foot);

    return card;
  }

  function renderCards() {
    els.grid.textContent = '';
    state.cards = state.data.items.map(function (item, index) {
      var card = createCard(item, index);
      els.grid.appendChild(card);
      return card;
    });
  }

  /* ---------- 필터 적용 ---------- */
  function applyFilter(catId, opts) {
    opts = opts || {};
    var animate = opts.animate !== false;
    var visible = 0;

    state.cards.forEach(function (card) {
      var show = catId === 'all' || card.dataset.category === catId;
      card.hidden = !show;
      if (!show) return;

      card.style.setProperty('--i', visible);
      if (animate) {
        card.style.animation = 'none';
        void card.offsetWidth; /* reflow → 애니메이션 재시작 */
        card.style.animation = '';
      }
      visible += 1;
    });

    state.active = catId;

    state.chipButtons.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.category === catId));
    });

    var label = catId === 'all' ? '전체' : categoryLabel(catId) || '전체';
    els.listTitle.textContent = label + ' 꿀템';

    if (els.liveStatus) {
      els.liveStatus.textContent = label + ' ' + visible + '개 아이템을 보여 주는 중';
    }

    var activeBtn = state.chipButtons.filter(function (btn) {
      return btn.dataset.category === catId;
    })[0];
    if (activeBtn && opts.scrollChip !== false) {
      var left = activeBtn.offsetLeft - (els.chips.clientWidth - activeBtn.offsetWidth) / 2;
      try {
        els.chips.scrollTo({ left: Math.max(0, left), behavior: animate ? 'smooth' : 'auto' });
      } catch (err) {
        els.chips.scrollLeft = Math.max(0, left);
      }
    }

    if (opts.updateHash !== false) {
      writeHashCategory(catId);
    }
  }

  /* ---------- 상태 화면(오류·빈 목록) ---------- */
  function showState(title, desc, retryLabel) {
    els.grid.textContent = '';
    state.cards = [];

    var box = document.createElement('div');
    box.className = 'state-card';
    box.setAttribute('role', 'status');

    var t = document.createElement('p');
    t.className = 'state-title';
    t.textContent = title;

    var d = document.createElement('p');
    d.className = 'state-desc';
    d.textContent = desc;

    box.appendChild(t);
    box.appendChild(d);

    if (retryLabel) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'state-btn';
      btn.textContent = retryLabel;
      btn.addEventListener('click', load);
      box.appendChild(btn);
    }

    els.grid.appendChild(box);
  }

  /* ---------- 이벤트 ---------- */
  function bindEvents() {
    els.chips.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.chip') : null;
      if (!btn || !els.chips.contains(btn)) return;
      var catId = btn.dataset.category;
      if (!catId || catId === state.active) return;
      applyFilter(catId);
    });

    window.addEventListener('hashchange', function () {
      if (!state.data) return;
      var target = readHashCategory();
      if (target !== state.active) applyFilter(target);
    });

    if (typeof ResizeObserver === 'function' && els.banner) {
      var ro = new ResizeObserver(syncBannerHeight);
      ro.observe(els.banner);
    }
    window.addEventListener('resize', syncBannerHeight);
    window.addEventListener('orientationchange', syncBannerHeight);
  }

  /* ---------- 데이터 로드 ---------- */
  function load() {
    els.grid.setAttribute('aria-busy', 'true');
    return fetch(ITEMS_URL, { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!data || !Array.isArray(data.items) || !Array.isArray(data.categories)) {
          throw new Error('Invalid items.json');
        }

        var categories = data.categories.filter(function (c) {
          return c && typeof c.id === 'string' && typeof c.label === 'string';
        });
        var hasAll = categories.some(function (c) {
          return c.id === 'all';
        });
        if (!hasAll) categories.unshift({ id: 'all', label: '전체' });

        state.data = data;
        state.categories = categories;

        var items = data.items.filter(function (it) {
          return it && typeof it.name === 'string' && it.name.trim() !== '';
        });
        state.data.items = items;

        /* 헤더 정보 */
        if (data.meta && data.meta.updatedAt) {
          els.updatedAt.textContent = formatDate(data.meta.updatedAt) + ' 업데이트';
        } else {
          els.updatedAt.textContent = '';
        }
        if (els.totalCount) els.totalCount.textContent = String(items.length);

        state.active = readHashCategory();

        renderChips();
        renderCards();
        applyFilter(state.active, { animate: false, scrollChip: false, updateHash: false });
        els.grid.setAttribute('aria-busy', 'false');
      })
      .catch(function () {
        els.grid.setAttribute('aria-busy', 'false');
        els.updatedAt.textContent = '';
        showState(
          '목록을 불러오지 못했어요.',
          '잠시 후 다시 시도해 주세요. 인터넷 연결이 끊겨 있거나 파일이 업데이트 중일 수 있어요.',
          '다시 불러오기'
        );
      });
  }

  /* ---------- 시작 ---------- */
  syncBannerHeight();
  bindEvents();
  load();
})();
