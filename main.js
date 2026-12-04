/* 온라인 전시 초대장 — content.json 로드, URL 파라미터, 스크롤/탭 로직 */
(() => {
  'use strict';

  const MAX_NAME = 20;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------------- 한글 조사 유틸 ---------------- */
  // 마지막 글자가 한글 음절이면 받침 여부(true/false), 아니면 null
  function hasBatchim(ch) {
    const code = (ch || '').charCodeAt(0);
    if (!(code >= 0xac00 && code <= 0xd7a3)) return null;
    return (code - 0xac00) % 28 !== 0;
  }
  // josa('나승환', '이', '가') → '이' / josa('주형주', '이', '가') → '가'
  // 한글이 아니면(영문 등) '이(가)'로 둘 다 표기
  function josa(word, withBatchim, withoutBatchim) {
    const last = Array.from(String(word)).pop();
    const b = hasBatchim(last);
    if (b === null) return `${withBatchim}(${withoutBatchim})`;
    return b ? withBatchim : withoutBatchim;
  }

  /* ---------------- URL 파라미터 ---------------- */
  function cleanName(v) {
    if (v == null) return '';
    const s = String(v)
      .replace(/[\u0000-\u001f\u007f]/g, '') // 제어문자 제거
      .replace(/\s+/g, ' ')
      .trim();
    return Array.from(s).slice(0, MAX_NAME).join(''); // 이모지/서로게이트 안전하게 자름
  }

  const params = new URLSearchParams(location.search);
  const state = {
    to: cleanName(params.get('to')),
    from: cleanName(params.get('from')),
    defaults: {
      to: $('[data-to]')?.textContent.trim() || '소중한 분',
      from: $('[data-from]')?.textContent.trim() || '',
    },
    title: $('[data-c="meta.title"]')?.textContent.trim() || '',
  };

  function applyNames() {
    const to = state.to || state.defaults.to;
    const from = state.from || state.defaults.from;
    // 반드시 textContent 사용 (XSS 방지)
    $$('[data-to]').forEach((el) => { el.textContent = to; });
    $$('[data-from]').forEach((el) => { el.textContent = from; });
    $$('[data-josa-from]').forEach((el) => { el.textContent = josa(from, '이', '가'); });
    document.title = `${to}님을 초대합니다${state.title ? ` | ${state.title}` : ''}`;
  }

  /* ---------------- content.json 렌더링 ---------------- */
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const isStr = (v) => typeof v === 'string' || typeof v === 'number';

  function render(c) {
    $$('[data-c]').forEach((el) => {
      const v = get(c, el.dataset.c);
      if (isStr(v)) el.textContent = v;
    });
    $$('[data-c-href]').forEach((el) => {
      const v = get(c, el.dataset.cHref);
      if (typeof v === 'string' && /^https?:\/\//i.test(v)) el.href = v;
    });
    $$('[data-c-paras]').forEach((el) => {
      const v = get(c, el.dataset.cParas);
      if (!Array.isArray(v)) return;
      el.replaceChildren(...v.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
    });
    $$('[data-c-list]').forEach((el) => {
      const v = get(c, el.dataset.cList);
      if (!Array.isArray(v)) return;
      el.replaceChildren(...v.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    });
    $$('[data-c-rows]').forEach((el) => {
      const v = get(c, el.dataset.cRows);
      const cols = (el.dataset.cCols || '').split(',');
      if (!Array.isArray(v)) return;
      el.replaceChildren(...v.map((row) => {
        const tr = document.createElement('tr');
        cols.forEach((key, i) => {
          const cell = document.createElement(i === 0 ? 'th' : 'td');
          if (i === 0) cell.scope = 'row';
          cell.textContent = row[key] ?? '';
          tr.append(cell);
        });
        return tr;
      }));
    });
    $$('[data-c-links]').forEach((el) => {
      const v = get(c, el.dataset.cLinks);
      if (!Array.isArray(v)) return;
      el.replaceChildren(...v.filter((l) => /^https?:\/\//i.test(l.url || '')).map((l) => {
        const li = document.createElement('li');
        const a = Object.assign(document.createElement('a'), {
          href: l.url, textContent: l.label, target: '_blank', rel: 'noopener',
        });
        li.append(a);
        return li;
      }));
    });

    if (c.meta) {
      if (c.meta.defaultTo) state.defaults.to = c.meta.defaultTo;
      if (c.meta.defaultFrom) state.defaults.from = c.meta.defaultFrom;
      if (c.meta.title) state.title = c.meta.title;
    }
  }

  async function loadContent() {
    try {
      const res = await fetch('content.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      render(await res.json());
    } catch (e) {
      // 실패하면 HTML 기본 텍스트를 그대로 둔다 (점진적 향상)
      console.warn('[invite] content.json 로드 실패, 기본 텍스트 사용', e);
    }
    applyNames();
    setupStagger();
    updateSnapMode();
  }

  /* ---------------- 스크롤 / 탭 ---------------- */
  const sections = $$('main > section[id]');
  const tabbar = $('.tabbar');
  const tabList = $('.tabbar__list');
  const tabs = new Map($$('[data-tab]').map((t) => [t.dataset.tab, t]));

  // 섹션 안 [data-reveal] 요소에 --delay 순번 부여
  function setupStagger() {
    sections.forEach((sec) => {
      $$('[data-reveal]', sec).forEach((el, i) => el.style.setProperty('--delay', i));
    });
  }

  // 모든 섹션이 화면 높이 이하일 때만 mandatory
  function updateSnapMode() {
    const vh = window.innerHeight;
    const allFit = sections.every((s) => s.offsetHeight <= vh + 1);
    document.documentElement.classList.toggle('snap-mandatory', allFit);
  }

  function setActiveTab(id) {
    tabs.forEach((t, key) => {
      if (key === id) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
    tabbar.classList.toggle('is-on-intro', id === 'intro');
    const tab = tabs.get(id);
    if (!tab) return;
    // 활성 탭을 가로 스크롤 영역 안에 보이게 (가운데 정렬).
    // element.scrollIntoView는 진행 중인 페이지 스무스 스크롤을 끊는 브라우저가 있어 탭 목록만 스크롤한다.
    const left = tab.offsetLeft - (tabList.clientWidth - tab.offsetWidth) / 2;
    tabList.scrollTo({ left, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  // 1) 활성 탭: 화면 세로 중앙선을 지나는 섹션 (화면보다 긴 섹션도 안정적으로 잡힘)
  const tabObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActiveTab(e.target.id); });
  }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 });

  // 2) 등장 애니메이션: 섹션이 50% 이상 보이거나, 화면의 절반 이상을 채우면 .is-active
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const rootH = e.rootBounds ? e.rootBounds.height : window.innerHeight;
      if (e.intersectionRatio >= 0.5 || e.intersectionRect.height >= rootH * 0.5) {
        e.target.classList.add('is-active');
      }
    });
  }, { threshold: [0, 0.25, 0.5, 0.75, 1] });

  sections.forEach((s) => { tabObserver.observe(s); revealObserver.observe(s); });

  // 탭 클릭 → 해당 섹션으로 스크롤
  tabs.forEach((tab, id) => {
    tab.addEventListener('click', (ev) => {
      const target = document.getElementById(id);
      if (!target) return;
      ev.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', location.pathname + location.search); // 공유 링크에 #해시가 남지 않게
    });
  });
  $('.intro__hint')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    $('#about').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(updateSnapMode, 150);
  });

  /* ---------------- 영상 ---------------- */
  const video = $('.intro__video');
  if (video) {
    const tryPlay = () => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
    // 인앱 브라우저 등에서 autoplay 속성이 무시될 때 대비
    video.muted = true;
    tryPlay();
    // 그래도 막히면 첫 터치 때 재생
    const onFirstTouch = () => { tryPlay(); window.removeEventListener('touchstart', onFirstTouch); };
    window.addEventListener('touchstart', onFirstTouch, { passive: true });

    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) tryPlay(); else video.pause();
    }, { threshold: 0.1 }).observe(video);

    // 영상 파일이 없으면 회색 placeholder가 보이도록 숨김
    const last = video.querySelector('source:last-of-type');
    last && last.addEventListener('error', () => { video.hidden = true; });
  }

  // 이미지 로드 실패 시 회색 placeholder만 남김
  $$('.media-ph img').forEach((img) => {
    img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true });
  });

  /* ---------------- 복사 / 토스트 ---------------- */
  const toastEl = $('.toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 1800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 아래 대체 방식 */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    document.body.append(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (!ok) window.prompt('아래 내용을 길게 눌러 복사하세요', text);
    return ok;
  }

  $('[data-copy-link]')?.addEventListener('click', async () => {
    const url = location.origin + location.pathname + location.search;
    if (await copyText(url)) toast('초대장 링크를 복사했어요');
  });
  $('[data-copy-address]')?.addEventListener('click', async () => {
    const addr = $('#address')?.textContent.trim();
    if (addr && await copyText(addr)) toast('주소를 복사했어요');
  });

  /* ---------------- 시작 ---------------- */
  applyNames();        // JSON 오기 전에도 이름 먼저 표시
  setupStagger();
  loadContent();

  window.Invite = { josa, hasBatchim, cleanName }; // 디버그/테스트용
})();
