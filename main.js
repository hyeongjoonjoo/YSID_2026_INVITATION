/* Path Forward 초대장 — content.json 로드, URL 파라미터, 스크롤 전환 */
(() => {
  'use strict';

  const MAX_NAME = 20;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));

  /* ---------------- 한글 조사 유틸 ---------------- */
  function hasBatchim(ch) {
    const code = (ch || '').charCodeAt(0);
    if (!(code >= 0xac00 && code <= 0xd7a3)) return null;
    return (code - 0xac00) % 28 !== 0;
  }
  function josa(word, withBatchim, withoutBatchim) {
    const b = hasBatchim(Array.from(String(word)).pop());
    if (b === null) return `${withBatchim}(${withoutBatchim})`;
    return b ? withBatchim : withoutBatchim;
  }

  /* ---------------- URL 파라미터 ---------------- */
  function cleanName(v) {
    if (v == null) return '';
    const s = String(v).replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, MAX_NAME).join('');
  }

  const params = new URLSearchParams(location.search);
  const state = {
    to: cleanName(params.get('to')),
    from: cleanName(params.get('from')),
    defaults: {
      to: $('[data-to]')?.textContent.trim() || '소중한 분',
      from: $('[data-from]')?.textContent.trim() || '',
    },
    title: 'Path Forward',
  };

  // 이름이 있으면 "주형준님", 없으면 기본값 "소중한 분"(님 없이) → "소중한 분을 … 초대합니다"
  function applyNames() {
    const to = state.to || state.defaults.to;
    const from = state.from || state.defaults.from;
    const hon = state.to ? '님' : '';
    // 반드시 textContent 사용 (XSS 방지)
    $$('[data-to]').forEach((el) => { el.textContent = to; });
    $$('[data-to-hon]').forEach((el) => { el.textContent = hon; });
    $$('[data-from]').forEach((el) => { el.textContent = from; });
    $$('[data-josa-from]').forEach((el) => { el.textContent = josa(from, '이', '가'); });
    document.title = `${to}${hon}을 초대합니다 | ${state.title}`;
  }

  /* ---------------- content.json 렌더링 ---------------- */
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const isStr = (v) => typeof v === 'string' || typeof v === 'number';

  // "{to}님", "{to}", "{from}" 토큰을 이름 span으로 바꿔 노드로 만든다 (innerHTML 사용 안 함)
  function tokenNodes(str) {
    return String(str).split(/(\{to\}님|\{to\}|\{from\})/).filter(Boolean).map((part) => {
      if (part === '{to}님' || part === '{to}') {
        const frag = document.createDocumentFragment();
        const name = document.createElement('span'); name.dataset.to = '';
        frag.append(name);
        if (part === '{to}님') { const hon = document.createElement('span'); hon.dataset.toHon = ''; frag.append(hon); }
        return frag;
      }
      if (part === '{from}') { const s = document.createElement('span'); s.dataset.from = ''; return s; }
      return document.createTextNode(part);
    });
  }

  function render(c) {
    $$('[data-c]').forEach((el) => {
      const v = get(c, el.dataset.c);
      if (isStr(v)) el.textContent = v;
    });
    $$('[data-c-href]').forEach((el) => {
      const v = get(c, el.dataset.cHref);
      if (typeof v === 'string' && /^https?:\/\//i.test(v)) el.href = v;
    });
    $$('[data-c-letter]').forEach((el) => {
      const v = get(c, el.dataset.cLetter);
      if (!Array.isArray(v)) return;
      el.replaceChildren(...v.map((para) => {
        const p = document.createElement('p');
        p.append(...tokenNodes(para));
        return p;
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
      console.warn('[invite] content.json 로드 실패, 기본 텍스트 사용', e);
    }
    applyNames();
    setupStagger();
  }

  /* ---------------- 스크롤: 인트로 → 초대글 블러 전환 ---------------- */
  const intro = $('#intro');
  const tabbar = $('.tabbar');
  let ticking = false;

  function updateProgress() {
    ticking = false;
    const h = intro.offsetHeight || window.innerHeight;
    const p = Math.min(1, Math.max(0, window.scrollY / h));
    root.style.setProperty('--p', p.toFixed(4));
    tabbar.classList.toggle('is-visible', p > 0.55);
  }
  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  /* ---------------- 섹션 / 탭 ---------------- */
  const sections = $$('main > section[id]');
  const tabList = $('.tabbar__list');
  const tabs = new Map($$('[data-tab]').map((t) => [t.dataset.tab, t]));

  function setupStagger() {
    sections.forEach((sec) => {
      $$('[data-reveal]', sec).forEach((el, i) => el.style.setProperty('--delay', i));
    });
  }

  function setActiveTab(id) {
    tabs.forEach((t, key) => {
      if (key === id) t.setAttribute('aria-current', 'true');
      else t.removeAttribute('aria-current');
    });
    const tab = tabs.get(id);
    if (!tab) return;
    const left = tab.offsetLeft - (tabList.clientWidth - tab.offsetWidth) / 2;
    tabList.scrollTo({ left, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  // 활성 탭: 화면 세로 중앙선을 지나는 섹션
  const tabObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) setActiveTab(e.target.id); });
  }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 });

  // 등장 애니메이션: 화면의 35% 이상 보이면 .is-active, 완전히 벗어나면 해제 → 탭을 오갈 때마다 다시 드러남
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const rootH = e.rootBounds ? e.rootBounds.height : window.innerHeight;
      if (e.intersectionRatio >= 0.35 || e.intersectionRect.height >= rootH * 0.35) {
        e.target.classList.add('is-active');
      } else if (!e.isIntersecting) {
        e.target.classList.remove('is-active');
      }
    });
  }, { threshold: [0, 0.15, 0.35, 0.6, 1] });

  sections.forEach((s) => { tabObserver.observe(s); revealObserver.observe(s); });

  tabs.forEach((tab, id) => {
    tab.addEventListener('click', (ev) => {
      const target = document.getElementById(id);
      if (!target) return;
      ev.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', location.pathname + location.search);
    });
  });
  $('.intro__hint')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    $('#invitation').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  /* ---------------- 영상 (초대글 섹션) ---------------- */
  const video = $('.invitation__video');
  if (video) {
    video.muted = true;
    const tryPlay = () => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) tryPlay(); else video.pause();
    }, { threshold: 0.2 }).observe(video);
    // 인앱 브라우저에서 자동재생이 막혔을 때 첫 터치로 재생
    window.addEventListener('touchstart', function once() {
      const r = video.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) tryPlay();
      window.removeEventListener('touchstart', once);
    }, { passive: true });
    const last = video.querySelector('source:last-of-type');
    last && last.addEventListener('error', () => { video.hidden = true; });
  }

  /* ---------------- 시작 ---------------- */
  applyNames();
  setupStagger();
  updateProgress();
  loadContent();

  window.Invite = { josa, hasBatchim, cleanName }; // 디버그/테스트용
})();
