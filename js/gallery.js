window.Theatre = window.Theatre || {};

/**
 * Lightbox & Interactive Stained-Glass Murals (Chapter II)
 */
class GalleryController {
  constructor(audio = null) {
    this.audio = audio;
    this.el = document.getElementById('lightbox');
    this.img = document.getElementById('lightbox-img');
    this.caption = document.getElementById('lightbox-caption');
    this.counter = document.getElementById('lightbox-counter');
    this.btnClose = document.getElementById('lightbox-close');
    this.btnPrev = document.getElementById('lightbox-prev');
    this.btnNext = document.getElementById('lightbox-next');

    this.items = [];
    this.index = 0;
    this.isOpen = false;
    this._switchTimer = null;

    this._bindEvents();
  }

  open(items, startIndex = 0, opts = {}) {
    this._lastFocus = document.activeElement;
    this.items = items;
    this.index = startIndex;
    this._onStepHighlight = opts.onStep || null;
    this._onCloseCleanup = opts.onClose || null;
    this.isOpen = true;
    this._render(false);
    this.el.classList.add('is-open');
    this.el.setAttribute('aria-hidden', 'false');
    this.btnClose.focus();
    this._playCurrentVoice();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.remove('is-open');
    this.el.setAttribute('aria-hidden', 'true');
    if (this.audio && typeof this.audio.stopCue === 'function') {
      this.audio.stopCue(true);
    }
    if (typeof this._onCloseCleanup === 'function') {
      this._onCloseCleanup();
      this._onCloseCleanup = null;
      this._onStepHighlight = null;
    }
    if (this._lastFocus && typeof this._lastFocus.focus === 'function') {
      this._lastFocus.focus();
      this._lastFocus = null;
    }
  }

  step(delta) {
    if (!this.isOpen || this.items.length <= 1) return;
    this.index = (this.index + delta + this.items.length) % this.items.length;
    this._render(true);
    if (typeof this._onStepHighlight === 'function') {
      this._onStepHighlight(this.index);
    }
    this._playCurrentVoice();
  }

  _playCurrentVoice() {
    const item = this.items[this.index];
    if (item && item.voice && this.audio && this.audio.enabled && typeof this.audio.playCue === 'function') {
      this.audio.playCue(item.voice);
    }
  }

  _render(animate = false) {
    const item = this.items[this.index];
    if (!item) return;

    const applyContent = () => {
      this.img.src = item.src;
      this.img.alt = item.alt || item.caption || '';
      this.caption.textContent = item.caption || '';
      this.img.classList.remove('is-switching');
    };

    if (this._switchTimer) {
      clearTimeout(this._switchTimer);
      this._switchTimer = null;
    }

    if (animate) {
      this.img.classList.add('is-switching');
      this._switchTimer = setTimeout(applyContent, 130);
    } else {
      applyContent();
    }

    const hasMultiple = this.items.length > 1;
    this.btnPrev.classList.toggle('is-hidden', !hasMultiple);
    this.btnNext.classList.toggle('is-hidden', !hasMultiple);
    if (this.counter) {
      this.counter.textContent = hasMultiple ? `${this.index + 1} / ${this.items.length}` : '';
    }
  }

  _bindEvents() {
    this.btnClose.addEventListener('click', () => this.close());
    this.btnPrev.addEventListener('click', (e) => {
      e.stopPropagation();
      this.step(-1);
    });
    this.btnNext.addEventListener('click', (e) => {
      e.stopPropagation();
      this.step(1);
    });
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) this.close();
    });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      if (e.key === 'Escape') this.close();
      else if (e.key === 'ArrowLeft') this.step(-1);
      else if (e.key === 'ArrowRight') this.step(1);
      else if (e.key === 'Tab') {
        const focusables = [this.btnClose, this.btnPrev, this.btnNext].filter(
          (b) => b && !b.classList.contains('is-hidden')
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Touch swipe inside lightbox
    let touchStartX = 0;
    let touchStartY = 0;
    this.el.addEventListener('touchstart', (e) => {
      if (!this.isOpen || !e.touches.length) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    this.el.addEventListener('touchend', (e) => {
      if (!this.isOpen || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        this.step(dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  bindInteractiveMurals(sceneEl, murals) {
    const cards = Array.from(sceneEl.querySelectorAll('.mural-card'));
    const lines = Array.from(sceneEl.querySelectorAll('.mural-line-btn'));

    const highlight = (key) => {
      cards.forEach((c) => c.classList.toggle('is-highlighted', c.dataset.mural === key));
      lines.forEach((l) => l.classList.toggle('is-highlighted', l.dataset.mural === key));
    };

    const clearHighlight = () => {
      cards.forEach((c) => c.classList.remove('is-highlighted'));
      lines.forEach((l) => l.classList.remove('is-highlighted'));
    };

    const galleryItems = murals.map((m) => ({
      src: m.src,
      alt: m.label,
      caption: m.text.replace(/^—\s*/, ''),
      voice: m.voice || null,
    }));

    const openMuralAt = (idx) => {
      if (murals[idx]) highlight(murals[idx].key);
      this.open(galleryItems, idx, {
        onStep: (newIdx) => {
          if (murals[newIdx]) highlight(murals[newIdx].key);
        },
        onClose: clearHighlight,
      });
    };

    cards.forEach((card, idx) => {
      card.addEventListener('mouseenter', () => highlight(card.dataset.mural));
      card.addEventListener('mouseleave', () => { if (!this.isOpen) clearHighlight(); });
      card.addEventListener('click', () => openMuralAt(idx));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openMuralAt(idx);
        }
      });
    });

    lines.forEach((btn, idx) => {
      btn.addEventListener('mouseenter', () => highlight(btn.dataset.mural));
      btn.addEventListener('mouseleave', () => { if (!this.isOpen) clearHighlight(); });
      btn.addEventListener('click', () => openMuralAt(idx));
    });
  }
}

window.Theatre.GalleryController = GalleryController;
