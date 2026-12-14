'use strict';

(() => {
  const ICONS = { boards: '🪵', doors: '🚪', windows: '🪟', custom: '🛠️' };
  const LABELS = { boards: 'Boards & Plywood', doors: 'Doors', windows: 'Windows', custom: 'Custom Work' };
  const state = { category: 'all', q: '', sort: 'id_asc', products: [] };
  const staticSite = document.body.dataset.siteMode === 'static';
  let staticProducts;

  const $ = (sel) => document.querySelector(sel);
  const el = (tag, props = {}, children = []) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const c of children) node.append(c);
    return node;
  };
  const inr = (n) => (n > 0 ? '₹' + n.toLocaleString('en-IN') : staticSite ? 'Price not listed' : 'Price on enquiry');

  async function api(path, options) {
    const res = await fetch(path, options);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function getProducts() {
    if (!staticSite) {
      const params = new URLSearchParams();
      if (state.category !== 'all') params.set('category', state.category);
      if (state.q) params.set('q', state.q);
      params.set('sort', state.sort);
      return api('/api/products?' + params.toString());
    }
    staticProducts ??= await api('products.json');
    const query = state.q.toLowerCase();
    const products = staticProducts.filter(p =>
      (state.category === 'all' || p.category === state.category) &&
      [p.name, p.wood_type, p.description].some(value => value.toLowerCase().includes(query)));
    if (state.sort === 'newest') products.sort((a, b) => b.id - a.id);
    if (state.sort === 'price_asc') products.sort((a, b) => a.price_inr - b.price_inr || a.id - b.id);
    if (state.sort === 'price_desc') products.sort((a, b) => b.price_inr - a.price_inr || a.id - b.id);
    return products;
  }

  function productThumb(p, interactive = true) {
    const props = { class: 'product-thumb' };
    if (interactive && p.image_url) {
      props.type = 'button';
      props['data-details'] = p.id;
      props['aria-label'] = 'View larger photo of ' + p.name;
    }
    const thumb = el(interactive && p.image_url ? 'button' : 'div', props);
    if (!p.image_url) {
      thumb.textContent = 'Photo not yet available';
      return thumb;
    }
    thumb.classList.add('has-photo');
    const image = el('img', {
      class: 'product-photo', src: p.image_url, alt: p.name + ' - product photograph',
      loading: interactive ? 'lazy' : 'eager', decoding: 'async',
    });
    image.addEventListener('error', () => {
      console.error('Could not load product photo:', p.image_url);
      thumb.classList.add('image-error');
      thumb.replaceChildren(el('span', { text: 'Photo could not load. Please contact us for this product image.' }));
    }, { once: true });
    thumb.append(image);
    if (interactive) thumb.append(el('span', { class: 'photo-hint', text: 'View larger' }));
    return thumb;
  }

  function productCard(p) {
    const actions = el('div', { class: 'product-actions' }, [
      el('button', { class: 'btn ghost', type: 'button', 'data-details': p.id, text: 'Details' }),
      ...(staticSite ? [] : [el('button', { class: 'btn primary', type: 'button', 'data-enquire': p.id, text: 'Enquire' })]),
    ]);
    return el('article', { class: 'product-card' }, [
      productThumb(p),
      el('div', { class: 'product-body' }, [
        el('span', { class: 'tag', text: LABELS[p.category] || p.category }),
        el('h3', { text: p.name }),
        el('p', { text: p.description }),
        el('div', { class: 'price', text: inr(p.price_inr) + (p.price_inr > 0 ? ' / ' + p.unit : '') }),
        ...(p.stock_confirmed === 0
          ? [el('span', { class: 'tag', text: staticSite ? 'Availability not listed' : 'Availability on enquiry' })]
          : p.in_stock ? [] : [el('span', { class: 'tag out', text: 'Out of stock' })]),
        actions,
      ]),
    ]);
  }

  function renderProducts() {
    const grid = $('#product-grid');
    grid.replaceChildren(...state.products.map(productCard));
    $('#status').textContent = state.products.length
      ? `${state.products.length} product${state.products.length === 1 ? '' : 's'} found`
      : 'No products match your search.';
  }

  async function loadProducts() {
    $('#status').textContent = 'Loading…';
    try {
      state.products = await getProducts();
      renderProducts();
    } catch (err) {
      $('#status').textContent = 'Could not load products. ' + err.message;
    }
  }

  function renderFilters(categories) {
    const all = [{ category: 'all', label: 'All', count: categories.reduce((s, c) => s + c.count, 0) }];
    const items = all.concat(categories.map((c) => ({ category: c.category, label: LABELS[c.category] || c.category, count: c.count })));
    $('#filters').replaceChildren(...items.map((c) => el('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(state.category === c.category),
      'data-cat': c.category, text: `${c.label} (${c.count})`,
    })));
  }

  function renderCategoryCards(categories) {
    $('#category-grid').replaceChildren(...categories.map((c) => el('button', {
      class: 'category-card', type: 'button', 'data-cat': c.category,
    }, [
      el('span', { class: 'icon', 'aria-hidden': 'true', text: ICONS[c.category] || '🪵' }),
      el('strong', { text: LABELS[c.category] || c.category }),
      el('span', { text: `${c.count} product${c.count === 1 ? '' : 's'}` }),
    ])));
  }

  function renderShowroom(products) {
    const samples = ['boards', 'doors', 'windows']
      .map((category) => products.find((p) => p.category === category))
      .filter(Boolean);
    if (!samples.length) return;
    $('#showroom-samples').replaceChildren(...samples.map((p) => el('a', {
      class: 'showroom-sample', href: '#catalogue', 'data-showroom-category': p.category,
      'aria-label': 'Browse ' + LABELS[p.category] + ' in the catalogue',
    }, [
      productThumb(p, false),
      el('strong', { text: LABELS[p.category] }),
      el('span', { text: 'Explore collection →' }),
    ])));
  }

  async function loadCategories() {
    const products = staticSite ? await getProducts() : await api('/api/products');
    const categories = (staticSite
      ? Object.keys(LABELS).map(category => ({ category, count: products.filter(p => p.category === category).length }))
      : await api('/api/categories')).filter((c) => c.count > 0);
    renderCategoryCards(categories);
    renderFilters(categories);
    renderShowroom(products);
    if (!staticSite) {
      const pick = products.map((p) => el('option', { value: p.id, text: `${p.name} (${LABELS[p.category]})` }));
      $('#enquiry-product').replaceChildren(el('option', { value: '', text: 'General enquiry' }), ...pick);
    }
  }

  function setCategory(cat) {
    state.category = cat;
    document.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    loadProducts();
  }

  function openDetails(id) {
    const p = state.products.find((x) => x.id === id);
    if (!p) return;
    const dialog = $('#product-dialog');
    const spec = el('dl', { class: 'spec' }, [
      el('dt', { text: 'Wood / type' }), el('dd', { text: p.wood_type }),
      el('dt', { text: 'Size' }), el('dd', { text: p.size || '—' }),
      el('dt', { text: 'Thickness' }), el('dd', { text: p.thickness_mm ? p.thickness_mm + ' mm' : 'Confirm on enquiry' }),
      el('dt', { text: 'Price' }), el('dd', { text: inr(p.price_inr) + (p.price_inr > 0 ? ' / ' + p.unit : '') }),
      el('dt', { text: 'Availability' }), el('dd', { text: p.stock_confirmed === 0 ? (staticSite ? 'Not listed' : 'Confirm on enquiry') : p.in_stock ? 'In stock' : 'Out of stock' }),
    ]);
    $('#dialog-body').replaceChildren(el('div', { class: 'dialog-inner' }, [
      productThumb(p, false),
      el('h2', { id: 'dialog-title', text: p.name }),
      el('p', { text: p.description }),
      spec,
      ...(staticSite ? [] : [el('button', { class: 'btn primary', type: 'button', 'data-enquire': p.id, text: 'Enquire about this product' })]),
    ]));
    if (!dialog.open) dialog.showModal();
  }

  function enquireAbout(id) {
    $('#enquiry-product').value = id ? String(id) : '';
    $('#dialog-body').closest('dialog').close();
    document.getElementById('enquire').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    $('#enquiry-form [name="name"]').focus({ preventScroll: true });
  }

  function setupForm() {
    const form = $('#enquiry-form');
    const msg = $('#form-msg');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msg.className = 'form-msg full';
      const fd = new FormData(form);
      const body = Object.fromEntries(fd.entries());
      const bad = [];
      for (const field of form.querySelectorAll('[required]')) {
        const ok = field.value.trim() !== '';
        field.classList.toggle('invalid', !ok);
        if (!ok) bad.push(field.name);
      }
      if (bad.length) {
        msg.classList.add('err');
        msg.textContent = 'Please fill in your ' + bad.join(' and ') + '.';
        return;
      }
      const submit = form.querySelector('button[type="submit"]');
      submit.disabled = true;
      try {
        const res = await api('/api/enquiries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        form.reset();
        form.querySelector('[name="quantity"]').value = '1';
        msg.classList.add('ok');
        msg.textContent = res.message;
      } catch (err) {
        msg.classList.add('err');
        msg.textContent = err.message;
      } finally {
        submit.disabled = false;
      }
    });
    form.querySelectorAll('[required]').forEach((f) => f.addEventListener('input', () => f.classList.remove('invalid')));
  }

  function setupEvents() {
    const photoMotion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    $('#product-grid').addEventListener('pointermove', (e) => {
      if (!photoMotion.matches || e.pointerType !== 'mouse') return;
      const thumb = e.target.closest('.product-thumb.has-photo');
      if (!thumb) return;
      const rect = thumb.getBoundingClientRect();
      thumb.style.setProperty('--tilt-x', ((0.5 - (e.clientY - rect.top) / rect.height) * 10).toFixed(2) + 'deg');
      thumb.style.setProperty('--tilt-y', (((e.clientX - rect.left) / rect.width - 0.5) * 14).toFixed(2) + 'deg');
    });
    $('#product-grid').addEventListener('pointerout', (e) => {
      const thumb = e.target.closest('.product-thumb.has-photo');
      if (thumb && !thumb.contains(e.relatedTarget)) {
        thumb.style.removeProperty('--tilt-x');
        thumb.style.removeProperty('--tilt-y');
      }
    });
    $('#filters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (b) setCategory(b.dataset.cat);
    });
    document.addEventListener('click', (e) => {
      const link = e.target.closest('[data-showroom-category]');
      if (link) setCategory(link.dataset.showroomCategory);
    });
    $('#category-grid').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]');
      if (b) {
        setCategory(b.dataset.cat);
        document.getElementById('catalogue').scrollIntoView({ behavior: 'smooth' });
      }
    });
    $('#product-grid').addEventListener('click', (e) => {
      const d = e.target.closest('[data-details]');
      const q = e.target.closest('[data-enquire]');
      if (d) openDetails(Number(d.dataset.details));
      if (q) enquireAbout(Number(q.dataset.enquire));
    });
    const dialog = $('#product-dialog');
    dialog.addEventListener('click', (e) => {
      const enq = e.target.closest('[data-enquire]');
      if (enq) return enquireAbout(Number(enq.dataset.enquire));
      if (e.target.closest('.close') || e.target === dialog) dialog.close();
    });

    let timer;
    $('#search').addEventListener('input', (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.q = e.target.value.trim();
        loadProducts();
      }, 250);
    });
    $('#sort').addEventListener('change', (e) => {
      state.sort = e.target.value;
      loadProducts();
    });
  }

  async function init() {
    setupEvents();
    if (!staticSite) setupForm();
    try {
      await loadCategories();
    } catch (err) {
      $('#status').textContent = 'Could not load categories. ' + err.message;
    }
    loadProducts();
  }

  init();
})();
