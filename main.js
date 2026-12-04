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
    to: cleanName(params.get('to')),   // 바뀌는 값은 받는 사람뿐 (보내는 사람·본문은 고정)
    defaults: {
      to: $('[data-to]')?.textContent.trim() || '소중한 분',
    },
    title: 'Path Forward',
  };

  // 이름이 있으면 "주형준님", 없으면 기본값 "소중한 분"(님 없이) → "소중한 분을 … 초대합니다"
  function applyNames() {
    const to = state.to || state.defaults.to;
    const hon = state.to ? '님' : '';
    // 반드시 textContent 사용 (XSS 방지)
    $$('[data-to]').forEach((el) => { el.textContent = to; });
    $$('[data-to-hon]').forEach((el) => { el.textContent = hon; });
    document.title = `${to}${hon}을 초대합니다 | ${state.title}`;
  }

  /* ---------------- content.json 렌더링 ---------------- */
  const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const isStr = (v) => typeof v === 'string' || typeof v === 'number';

  // "{to}님", "{to}" 토큰을 이름 span으로 바꿔 노드로 만든다 (innerHTML 사용 안 함)
  function tokenNodes(str) {
    return String(str).split(/(\{to\}님|\{to\})/).filter(Boolean).map((part) => {
      if (part === '{to}님' || part === '{to}') {
        const frag = document.createDocumentFragment();
        const name = document.createElement('span'); name.dataset.to = '';
        frag.append(name);
        if (part === '{to}님') { const hon = document.createElement('span'); hon.dataset.toHon = ''; frag.append(hon); }
        return frag;
      }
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
  const progressEls = [$('.backdrop'), intro].filter(Boolean);
  let ticking = false;
  let lastP = '';

  function updateProgress() {
    ticking = false;
    const h = intro.offsetHeight || window.innerHeight;
    const p = Math.min(1, Math.max(0, window.scrollY / h));
    const v = p.toFixed(4);
    if (v !== lastP) { lastP = v; progressEls.forEach((el) => el.style.setProperty('--p', v)); }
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
      pager.go(pager.topOf(target));
      history.replaceState(null, '', location.pathname + location.search);
    });
  });
  $('.intro__hint')?.addEventListener('click', (ev) => {
    ev.preventDefault();
    pager.go(pager.topOf($('#invitation')));
  });


  /* ---------------- 섹션 넘김 ---------------- */
  // 조금만 스크롤해도(휠 한 칸, 짧은 드래그) 진행 방향 섹션으로 '한 번에' 부드럽게 이동.
  // 손을 뗄 때까지 기다리지 않고 제스처를 감지한 즉시 한 동작으로 움직여서 끊김이 없음.
  // 화면보다 긴 섹션(초대글·오시는 길)은 안에서는 그냥 스크롤되고, 끝에 닿으면 다음 섹션으로 넘어감.
  const pager = (() => {
    const html = document.documentElement;
    const footer = $('.footer');
    let busy = false;

    // 각 섹션이 머물 수 있는 스크롤 범위 [top, end] (화면보다 짧으면 top === end)
    const stops = () => {
      const maxY = html.scrollHeight - window.innerHeight;
      return [...sections, footer].filter(Boolean).map((el) => {
        const top = Math.min(el.offsetTop, maxY);
        const end = Math.min(Math.max(top, el.offsetTop + el.offsetHeight - window.innerHeight), maxY);
        return { top, end };
      });
    };

    // dir 방향으로 넘길 목표 위치. 긴 섹션 안에서 아직 더 스크롤할 여지가 있으면 null(기본 스크롤)
    function targetFor(y, dir) {
      const list = stops();
      const cur = list.find((s) => y >= s.top - 2 && y <= s.end + 2);
      if (cur && (dir > 0 ? y < cur.end - 2 : y > cur.top + 2)) return null;
      if (dir > 0) {
        const next = list.find((s) => s.top > y + 2);
        return next ? next.top : null;
      }
      const prev = list.filter((s) => s.end < y - 2).pop();
      return prev ? prev.end : null;
    }

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    function go(y) {
      const from = window.scrollY;
      const dist = y - from;
      if (Math.abs(dist) < 1) return;
      if (reduceMotion.matches) { window.scrollTo(0, y); return; }
      busy = true;
      html.classList.add('is-paging');          // 이동 중에는 CSS 스냅이 끼어들지 않게
      const dur = Math.min(900, Math.max(600, Math.abs(dist) * 0.6));
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        window.scrollTo(0, from + dist * ease(t));
        if (t < 1) requestAnimationFrame(step);
        else { html.classList.remove('is-paging'); busy = false; }
      };
      requestAnimationFrame(step);
    }

    // 휠 / 트랙패드: 한 번의 연속 입력(관성 포함)당 한 섹션만 이동
    let lastWheel = 0;
    let streamUsed = false;
    let streamNative = false;  // 이번 입력이 긴 섹션 안 스크롤이었으면, 끝에 닿아도 같은 입력으로는 안 넘김
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey) return;                     // 핀치 줌
      const now = performance.now();
      if (now - lastWheel > 220) { streamUsed = false; streamNative = false; }
      lastWheel = now;
      if (busy || streamUsed) { e.preventDefault(); return; }
      if (Math.abs(e.deltaY) < 2) return;
      const target = targetFor(window.scrollY, Math.sign(e.deltaY));
      if (target === null) { streamNative = true; return; }
      e.preventDefault();
      if (streamNative) return;
      streamUsed = true;
      go(target);
    }, { passive: false });

    // 터치: 드래그 방향이 정해지는 순간 판단 → 섹션 이동이면 기본 스크롤을 막고 바로 이동
    let y0 = 0;
    let mode = null;
    window.addEventListener('touchstart', (e) => {
      y0 = e.touches[0].clientY;
      mode = busy ? 'page' : null;
    }, { passive: true });
    window.addEventListener('touchmove', (e) => {
      if (e.touches.length > 1) return;
      if (busy || mode === 'done') { e.cancelable && e.preventDefault(); return; }
      if (mode === 'native') return;
      const dy = y0 - e.touches[0].clientY;
      if (Math.abs(dy) < 8) return;
      const target = targetFor(window.scrollY, Math.sign(dy));
      if (target === null) { mode = 'native'; return; }
      e.cancelable && e.preventDefault();
      mode = 'done';
      go(target);
    }, { passive: false });

    return { go, topOf: (el) => Math.min(el.offsetTop, html.scrollHeight - window.innerHeight) };
  })();

  /* ---------------- 영상 (초대글 섹션) ---------------- */
  // 섹션에 들어올 때마다 처음부터 한 번 재생 → 끝나면 마지막 프레임에서 정지.
  // 벗어나면 멈추고, 다시 들어오면 처음부터 새로 재생.
  const video = $('.invitation__video');
  if (video) {
    video.muted = true;
    video.loop = false;
    let visiting = false;
    const playFromStart = () => {
      try { video.currentTime = 0; } catch (e) { /* 메타데이터 로드 전 */ }
      const p = video.play(); if (p && p.catch) p.catch(() => {});
    };
    new IntersectionObserver(([e]) => {
      if (e.intersectionRatio >= 0.35 && !visiting) { visiting = true; playFromStart(); }
      else if (!e.isIntersecting && visiting) { visiting = false; video.pause(); }
    }, { threshold: [0, 0.35] }).observe(video);
    // 인앱 브라우저에서 자동재생이 막혔을 때: 영상이 보이는 상태에서 첫 터치로 재생
    window.addEventListener('touchstart', function once() {
      if (visiting && video.paused && !video.ended) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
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
