// Scroll-driven measurement, reveal, and smooth scroll-progress controller
// Runs inside React useEffect and cleans up all observers/listeners on unmount.

export function initUmbrellaMotionKit(root: HTMLElement): () => void {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const live = document.documentElement.hasAttribute('data-8b-live') && !reducedMotion;
  const cleanups: Array<() => void> = [];
  const measures = new Set<() => void>();
  let queued = false;
  let lastObservedWidth = root.clientWidth;

  const box = (element: Element) => {
    if (!(element instanceof HTMLElement)) {
      const r = element.getBoundingClientRect();
      return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
    }
    let x = 0;
    let y = 0;
    let node: HTMLElement | null = element;
    while (node) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent as HTMLElement | null;
    }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
  };

  const setVars = (element: HTMLElement, vars: Record<string, string | number>) => {
    for (const [name, value] of Object.entries(vars)) {
      element.style.setProperty(name, String(value));
    }
  };

  const runMeasure = (fn: () => void) => {
    try {
      fn();
    } catch (err) {
      console.warn('[umbrella-motion] measure failed', err);
    }
  };

  const realign = () => {
    if (typeof document.getAnimations !== 'function') return;
    document.getAnimations().forEach((animation) => {
      if (
        animation.timeline &&
        animation.timeline !== document.timeline &&
        animation.playState === 'running'
      ) {
        animation.pause();
        animation.play();
      }
    });
  };

  const remeasure = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      measures.forEach(runMeasure);
      realign();
    });
  };

  // Index items inside [data-8b-items]
  const indexItems = () => {
    root.querySelectorAll<HTMLElement>('[data-8b-items]').forEach((group) => {
      const selector = group.getAttribute('data-8b-items');
      if (!selector) return;
      try {
        const items = Array.from(group.querySelectorAll<HTMLElement>(selector));
        items.forEach((item, index) => {
          item.style.setProperty('--i', String(index));
          item.style.setProperty('--n', String(items.length));
        });
      } catch {
        // Ignore invalid selector
      }
    });
  };
  indexItems();
  measures.add(indexItems);

  // Measure navigation height so hero and sticky elements offset cleanly
  const nav = root.querySelector<HTMLElement>('#navigation');
  if (nav) {
    let lastNavH = 0;
    const syncNavHeight = () => {
      const h = nav.offsetHeight;
      if (h !== lastNavH) {
        lastNavH = h;
        document.documentElement.style.setProperty('--navigation-height', `${h}px`);
      }
    };
    syncNavHeight();
    const navRo = new ResizeObserver(() => requestAnimationFrame(syncNavHeight));
    navRo.observe(nav);
    cleanups.push(() => navRo.disconnect());
  }

  if (reducedMotion) {
    root.querySelectorAll<HTMLElement>('[data-8b-motion]').forEach((el) => {
      el.classList.add('is-in');
    });
    return () => {
      cleanups.forEach((fn) => fn());
    };
  }

  // Reveal [data-8b-motion] elements smoothly on enter AND if already past/inside viewport
  const enterElements = Array.from(root.querySelectorAll<HTMLElement>('[data-8b-motion]'));
  const revealIfVisible = () => {
    const threshold = window.innerHeight * 0.94;
    enterElements.forEach((el) => {
      if (el.classList.contains('is-in')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top <= threshold) {
        el.classList.add('is-in');
      }
    });
  };

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: '0px 0px -4% 0px', threshold: 0.01 }
  );
  enterElements.forEach((el) => io.observe(el));
  revealIfVisible();
  cleanups.push(() => io.disconnect());

  // Smooth scroll progress for sections even if CSS view-timeline behaves differently across panes
  if (live) {
    // Pause infinite CSS loops outside viewport
    const watchOff = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        entry.target.toggleAttribute('data-8b-off', !entry.isIntersecting);
      });
    });
    const opFirst = root.querySelector<HTMLElement>('.op-first');
    if (opFirst) {
      watchOff.observe(opFirst);
      cleanups.push(() => watchOff.disconnect());
    }

    // Scene: opening-door
    const opening = root.querySelector<HTMLElement>('#opening');
    const opArch = opening?.querySelector<HTMLElement>('.op-shape--arch');
    const opDoor = opening?.querySelector<HTMLElement>('.op-door');
    const opSecond = opening?.querySelector<HTMLElement>('.op-second');
    if (opening && opArch && opDoor && opSecond) {
      const measureOpening = () => {
        const s = box(opening);
        const a = box(opArch);
        const d = box(opDoor);
        const o = box(opSecond);
        if (a.w > 0 && a.h > 0) {
          setVars(opening, {
            '--opening-dx': `${d.x - a.x}px`,
            '--opening-dy': `${d.y - a.y}px`,
            '--opening-sx': d.w / a.w,
            '--opening-sy': d.h / a.h,
            '--opening-u': `${Math.max(360, (o.y - s.y) / 1.15)}px`,
          });
        }
      };
      measures.add(measureOpening);
      runMeasure(measureOpening);
    }

    // Scene: doors-open
    const doorsGrid = root.querySelector<HTMLElement>('#doors .dr-grid');
    if (doorsGrid) {
      const doors = Array.from(doorsGrid.querySelectorAll<HTMLElement>('.dr-door'));
      const measureDoors = () => {
        const g = box(doorsGrid);
        doors.forEach((door, index) => {
          const d = box(door);
          setVars(door, {
            '--doors-shift': `${g.w / 2 - (d.x + d.w / 2)}px`,
            '--doors-side': index ? 1 : -1,
          });
        });
      };
      measures.add(measureDoors);
      runMeasure(measureDoors);
    }

    // Scene: pillars-deal
    const pillarsRow = root.querySelector<HTMLElement>('#pillars .sp-row');
    if (pillarsRow) {
      const panels = Array.from(pillarsRow.querySelectorAll<HTMLElement>(':scope > li'));
      const measurePillars = () => {
        const r = box(pillarsRow);
        panels.forEach((panel) => {
          const p = box(panel);
          setVars(panel, {
            '--species-x': `${r.w / 2 - (p.x - r.x + p.w / 2)}px`,
            '--species-y': `${r.h / 2 - (p.y - r.y + p.h / 2) + 28}px`,
          });
        });
      };
      measures.add(measurePillars);
      runMeasure(measurePillars);
    }

    // Scene: contact-arch
    const contactPanel = root.querySelector<HTMLElement>('#contact .ct-panel');
    if (contactPanel) {
      const measureContact = () => {
        setVars(contactPanel, { '--contact-half': `${contactPanel.offsetWidth / 2}px` });
      };
      measures.add(measureContact);
      runMeasure(measureContact);
    }
  }

  // Scene: facilities-track (JS-driven sticky horizontal scroll + parabolic wave so all 6 cards glide smoothly in every browser)
  const facSection = root.querySelector<HTMLElement>('#facilities');
  const facTrack = facSection?.querySelector<HTMLElement>('.pt-track');
  if (facSection && facTrack) {
    const cards = Array.from(facTrack.querySelectorAll<HTMLElement>('.pt-card'));
    let distance = 0;
    let top = 0;
    let centres: number[] = [];

    const updateTrack = () => {
      const width = window.innerWidth || 1;
      const shift = distance > 0 ? Math.min(distance, Math.max(0, window.scrollY - top)) : 0;
      facTrack.style.transform = `translate3d(${-shift.toFixed(1)}px, 0, 0)`;

      cards.forEach((card, index) => {
        const raw = Math.min(1.3, Math.max(-1.3, ((centres[index] ?? 0) - shift - width / 2) / width));
        const d = Math.sign(raw) * Math.max(0, Math.abs(raw) - 0.12);
        card.style.transform = `translate3d(0, ${(52 * d * d).toFixed(1)}px, 0) rotate(${(5.5 * d).toFixed(2)}deg)`;
      });
    };

    const measureFac = () => {
      // Temporarily reset transform for exact box measurements
      facTrack.style.transform = 'translate3d(0,0,0)';
      distance = Math.max(0, facTrack.scrollWidth - document.documentElement.clientWidth + 64);
      setVars(facSection, { '--patients-distance': `${distance}px` });
      top = box(facSection).y;
      centres = cards.map((card) => {
        const b = box(card);
        return b.x + b.w / 2;
      });
      updateTrack();
    };

    measures.add(measureFac);
    runMeasure(measureFac);

    let scrollRaf = 0;
    const onScroll = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          revealIfVisible();
          updateTrack();
        });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    });
  } else {
    let scrollRaf = 0;
    const onScroll = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          revealIfVisible();
        });
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    cleanups.push(() => {
      window.removeEventListener('scroll', onScroll);
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
    });
  }

  // Only remeasure on width changes to prevent ResizeObserver height feedback loops
  const onWindowResize = () => {
    const w = root.clientWidth;
    if (w !== lastObservedWidth) {
      lastObservedWidth = w;
      remeasure();
    }
  };
  window.addEventListener('resize', onWindowResize, { passive: true });
  cleanups.push(() => window.removeEventListener('resize', onWindowResize));

  window.addEventListener('load', remeasure);
  cleanups.push(() => window.removeEventListener('load', remeasure));

  document.fonts?.ready.then(remeasure);
  requestAnimationFrame(realign);

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
