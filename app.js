(() => {
  const STORAGE_KEY = 'couple_packing_app_v1';
  const ASSIGNEE_ORDER = ['me', 'her', 'both', 'unassigned'];
  const CATEGORIES = window.PACKING_CATEGORIES || [];
  const DEFAULT_TEMPLATES = window.DEFAULT_TEMPLATES || [];

  const uid = (prefix = 'id') =>
    `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const escapeHtml = (str = '') =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const encodeShareCode = (obj) => {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return 'PACK1:' + btoa(binary);
  };

  const decodeShareCode = (code) => {
    const trimmed = String(code || '').trim();
    if (!trimmed.startsWith('PACK1:')) {
      throw new Error('口令格式不正确，请确认以 PACK1: 开头');
    }
    const base64 = trimmed.slice(6).replace(/\s+/g, '');
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  };

  const cloneTemplateItems = (tplItems = []) =>
    tplItems.map((it) => ({
      id: uid('item'),
      name: it.name,
      category: it.category || 'misc',
      assignee: ASSIGNEE_ORDER.includes(it.assignee) ? it.assignee : 'unassigned',
      qty: Math.max(1, Number(it.qty) || 1),
      note: it.note || '',
      checkedMe: false,
      checkedHer: false
    }));

  const createInitialState = () => {
    const firstTpl = DEFAULT_TEMPLATES[0] || { name: '周末短途游', emoji: '🚄', items: [] };
    const firstTrip = {
      id: uid('trip'),
      name: firstTpl.name,
      emoji: firstTpl.emoji,
      date: '',
      createdAt: Date.now(),
      items: cloneTemplateItems(firstTpl.items)
    };
    return {
      settings: {
        meName: '我',
        meEmoji: '👦',
        herName: '女朋友',
        herEmoji: '👧'
      },
      activeTripId: firstTrip.id,
      trips: [firstTrip],
      customTemplates: []
    };
  };

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.trips) || parsed.trips.length === 0) {
        return createInitialState();
      }
      parsed.settings = Object.assign(
        { meName: '我', meEmoji: '👦', herName: '女朋友', herEmoji: '👧' },
        parsed.settings || {}
      );
      parsed.customTemplates = Array.isArray(parsed.customTemplates) ? parsed.customTemplates : [];
      if (!parsed.trips.some((t) => t.id === parsed.activeTripId)) {
        parsed.activeTripId = parsed.trips[0].id;
      }
      return parsed;
    } catch {
      return createInitialState();
    }
  };

  let state = loadState();
  let ui = {
    activeTab: 'list',
    filter: 'all',
    search: '',
    hidePacked: false,
    modalAssignee: 'me',
    modalCategory: 'misc'
  };

  const saveState = (skipSync = false) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (!skipSync && window.CloudSync) {
        window.CloudSync.schedulePush();
      }
    } catch (e) {
      showToast('本地存储空间不足，保存失败');
    }
  };

  const getActiveTrip = () =>
    state.trips.find((t) => t.id === state.activeTripId) || state.trips[0];

  const getAllTemplates = () => [...state.customTemplates, ...DEFAULT_TEMPLATES];

  const isItemDone = (item) => {
    if (item.assignee === 'both') return Boolean(item.checkedMe && item.checkedHer);
    if (item.assignee === 'me') return Boolean(item.checkedMe);
    if (item.assignee === 'her') return Boolean(item.checkedHer);
    return Boolean(item.checkedMe || item.checkedHer);
  };

  const getAssigneeLabel = (assignee) => {
    if (assignee === 'me') return `${state.settings.meName}带`;
    if (assignee === 'her') return `${state.settings.herName}带`;
    if (assignee === 'both') return '各自都带';
    return '待认领';
  };

  const shortName = (name) => (name.length > 3 ? name.slice(0, 3) : name);

  // Toast 提示
  let toastTimer = null;
  const showToast = (msg) => {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
  };

  // 弹窗控制
  const openModal = (id) => {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    document.getElementById('modalBackdrop').classList.remove('hidden');
    document.getElementById(id).classList.remove('hidden');
  };

  const closeAllModals = () => {
    document.getElementById('modalBackdrop').classList.add('hidden');
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
  };

  // 渲染称呼相关文案
  const renderLabels = () => {
    const { meName, meEmoji, herName, herEmoji } = state.settings;
    document.getElementById('labelMeProgress').textContent = `${meEmoji} ${meName}`;
    document.getElementById('labelHerProgress').textContent = `${herEmoji} ${herName}`;
    document.getElementById('pillMe').textContent = `${meName}带`;
    document.getElementById('pillHer').textContent = `${herName}带`;
    document.getElementById('segMe').textContent = `${meEmoji} ${meName}带`;
    document.getElementById('segHer').textContent = `${herEmoji} ${herName}带`;
  };

  // 渲染顶部行程信息
  const renderHeader = () => {
    const trip = getActiveTrip();
    document.getElementById('headerTripEmoji').textContent = trip.emoji || '✈️';
    document.getElementById('headerTripName').textContent = trip.name;
    document.getElementById('headerTripDate').textContent = trip.date
      ? `出发日期：${trip.date}`
      : `共 ${trip.items.length} 件物品 · 点击切换行程`;
  };

  // 渲染进度卡片
  const renderProgress = () => {
    const trip = getActiveTrip();
    const items = trip.items;
    const total = items.length;
    const totalDone = items.filter(isItemDone).length;

    const meItems = items.filter((i) => i.assignee === 'me' || i.assignee === 'both');
    const meDone = meItems.filter((i) => i.checkedMe).length;

    const herItems = items.filter((i) => i.assignee === 'her' || i.assignee === 'both');
    const herDone = herItems.filter((i) => i.checkedHer).length;

    const unassignedCount = items.filter((i) => i.assignee === 'unassigned').length;

    document.getElementById('totalDoneCount').textContent = totalDone;
    document.getElementById('totalItemCount').textContent = total;
    document.getElementById('meProgressText').textContent = `${meDone}/${meItems.length}`;
    document.getElementById('herProgressText').textContent = `${herDone}/${herItems.length}`;

    document.getElementById('meProgressFill').style.width =
      meItems.length ? `${Math.round((meDone / meItems.length) * 100)}%` : '0%';
    document.getElementById('herProgressFill').style.width =
      herItems.length ? `${Math.round((herDone / herItems.length) * 100)}%` : '0%';

    const banner = document.getElementById('unassignedBanner');
    if (unassignedCount > 0) {
      document.getElementById('unassignedCount').textContent = unassignedCount;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  };

  // 渲染物品清单
  const renderPackingList = () => {
    const trip = getActiveTrip();
    const container = document.getElementById('packingListContainer');
    const q = ui.search.trim().toLowerCase();

    const filtered = trip.items.filter((item) => {
      if (ui.filter === 'me' && item.assignee !== 'me' && item.assignee !== 'both') return false;
      if (ui.filter === 'her' && item.assignee !== 'her' && item.assignee !== 'both') return false;
      if (ui.filter === 'both' && item.assignee !== 'both') return false;
      if (ui.filter === 'unassigned' && item.assignee !== 'unassigned') return false;
      if (ui.filter === 'unpacked' && isItemDone(item)) return false;

      if (ui.hidePacked) {
        if (ui.filter === 'me' && item.checkedMe) return false;
        if (ui.filter === 'her' && item.checkedHer) return false;
        if (ui.filter !== 'me' && ui.filter !== 'her' && isItemDone(item)) return false;
      }

      if (q) {
        const hay = `${item.name} ${item.note || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🧳</div>
          <strong>这里还没有符合条件的物品</strong>
          <p>点击右下角「添加物品」，或切换顶部筛选条件看看</p>
        </div>
      `;
      return;
    }

    const meShort = escapeHtml(shortName(state.settings.meName));
    const herShort = escapeHtml(shortName(state.settings.herName));

    const groupsHtml = CATEGORIES.map((cat) => {
      const catItems = filtered.filter((i) => (i.category || 'misc') === cat.id);
      if (catItems.length === 0) return '';

      const catDone = catItems.filter(isItemDone).length;
      const itemsHtml = catItems
        .map((item) => {
          const done = isItemDone(item);
          let checkHtml = '';
          if (item.assignee === 'both') {
            checkHtml = `
              <div class="dual-checks">
                <button type="button" class="mini-check me ${item.checkedMe ? 'checked' : ''}"
                  data-action="toggle-me" data-id="${item.id}" title="${meShort}是否装好">
                  ${item.checkedMe ? '✓' : '○'} ${meShort}
                </button>
                <button type="button" class="mini-check her ${item.checkedHer ? 'checked' : ''}"
                  data-action="toggle-her" data-id="${item.id}" title="${herShort}是否装好">
                  ${item.checkedHer ? '✓' : '○'} ${herShort}
                </button>
              </div>
            `;
          } else {
            const checked =
              item.assignee === 'me'
                ? item.checkedMe
                : item.assignee === 'her'
                ? item.checkedHer
                : item.checkedMe || item.checkedHer;
            checkHtml = `
              <button type="button" class="check-btn ${item.assignee} ${checked ? 'checked' : ''}"
                data-action="toggle-single" data-id="${item.id}" aria-label="标记已装包">
                ✓
              </button>
            `;
          }

          return `
            <div class="item-card ${done ? 'is-done' : ''}" data-item-id="${item.id}">
              ${checkHtml}
              <div class="item-body" data-action="edit-item" data-id="${item.id}">
                <div class="item-title-row">
                  <span class="item-name">${escapeHtml(item.name)}</span>
                  ${item.qty > 1 ? `<span class="qty-badge">×${item.qty}</span>` : ''}
                </div>
                ${item.note ? `<div class="item-note">📝 ${escapeHtml(item.note)}</div>` : ''}
              </div>
              <button type="button" class="assignee-tag ${item.assignee}"
                data-action="cycle-assignee" data-id="${item.id}" title="点击快速切换由谁来带">
                ${escapeHtml(getAssigneeLabel(item.assignee))}
              </button>
            </div>
          `;
        })
        .join('');

      return `
        <div class="category-group">
          <div class="category-head">
            <span class="category-title">${cat.icon} ${cat.name}</span>
            <span class="category-count">${catDone}/${catItems.length}</span>
          </div>
          <div class="item-list">${itemsHtml}</div>
        </div>
      `;
    }).join('');

    container.innerHTML = groupsHtml;
  };

  // 渲染模板库
  const renderTemplates = () => {
    const grid = document.getElementById('templateGrid');
    const allTemplates = getAllTemplates();

    grid.innerHTML = allTemplates
      .map(
        (tpl) => `
      <div class="info-card">
        <div class="info-card-top">
          <div class="card-emoji">${escapeHtml(tpl.emoji || '📋')}</div>
          <div class="card-meta">
            <div class="card-title-row">
              <span class="card-title">${escapeHtml(tpl.name)}</span>
              <span class="badge">${tpl.items.length} 件物品</span>
              ${tpl.builtin ? '' : '<span class="badge active-badge">自定义</span>'}
            </div>
            <p class="card-desc">${escapeHtml(tpl.desc || '点击一键套用此场景模板')}</p>
          </div>
        </div>
        <div class="card-actions">
          <button type="button" class="card-btn primary" data-tpl-action="new-trip" data-tpl-id="${tpl.id}">
            用此模板新建行程
          </button>
          <button type="button" class="card-btn" data-tpl-action="append" data-tpl-id="${tpl.id}">
            追加到当前清单
          </button>
          ${
            tpl.builtin
              ? ''
              : `<button type="button" class="card-btn danger" data-tpl-action="delete" data-tpl-id="${tpl.id}">删除</button>`
          }
        </div>
      </div>
    `
      )
      .join('');
  };

  // 渲染行程列表
  const renderTrips = () => {
    const list = document.getElementById('tripList');
    list.innerHTML = state.trips
      .map((trip) => {
        const isCurrent = trip.id === state.activeTripId;
        const done = trip.items.filter(isItemDone).length;
        const total = trip.items.length;
        return `
          <div class="info-card ${isCurrent ? 'current-trip' : ''}">
            <div class="info-card-top">
              <div class="card-emoji">${escapeHtml(trip.emoji || '✈️')}</div>
              <div class="card-meta">
                <div class="card-title-row">
                  <span class="card-title">${escapeHtml(trip.name)}</span>
                  ${isCurrent ? '<span class="badge active-badge">当前使用</span>' : ''}
                </div>
                <p class="card-desc">
                  ${trip.date ? `出发：${escapeHtml(trip.date)} · ` : ''}进度 ${done}/${total} 件
                </p>
              </div>
            </div>
            <div class="card-actions">
              ${
                isCurrent
                  ? `<button type="button" class="card-btn primary" data-trip-action="open" data-trip-id="${trip.id}">查看清单</button>`
                  : `<button type="button" class="card-btn primary" data-trip-action="switch" data-trip-id="${trip.id}">切换到此行程</button>`
              }
              <button type="button" class="card-btn" data-trip-action="duplicate" data-trip-id="${trip.id}">复制复用</button>
              <button type="button" class="card-btn" data-trip-action="edit" data-trip-id="${trip.id}">编辑</button>
              ${
                state.trips.length > 1
                  ? `<button type="button" class="card-btn danger" data-trip-action="delete" data-trip-id="${trip.id}">删除</button>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');
  };

  const renderAll = () => {
    renderLabels();
    renderHeader();
    renderProgress();
    renderPackingList();
    renderTemplates();
    renderTrips();
  };

  // Tab 切换
  const switchTab = (tab) => {
    ui.activeTab = tab;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
    const map = { list: 'viewList', templates: 'viewTemplates', trips: 'viewTrips' };
    document.getElementById(map[tab]).classList.add('active');
    document.querySelector(`.nav-item[data-tab="${tab}"]`).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setFilter = (filter) => {
    ui.filter = filter;
    document.querySelectorAll('#filterPills .pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.filter === filter);
    });
    renderPackingList();
  };

  // 渲染弹窗里的分类选择按钮
  const renderCategorySelector = (selectedId) => {
    ui.modalCategory = selectedId || 'misc';
    const wrap = document.getElementById('categorySelector');
    wrap.innerHTML = CATEGORIES.map(
      (cat) => `
      <button type="button" class="cat-btn ${cat.id === ui.modalCategory ? 'active' : ''}" data-cat="${cat.id}">
        ${cat.icon} ${cat.name}
      </button>
    `
    ).join('');
  };

  const setModalAssignee = (assignee) => {
    ui.modalAssignee = assignee;
    document.querySelectorAll('#assigneeSelector .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.assignee === assignee);
    });
  };

  const openAddItemModal = () => {
    document.getElementById('itemModalTitle').textContent = '添加物品';
    document.getElementById('editItemId').value = '';
    document.getElementById('itemName').value = '';
    document.getElementById('itemQty').value = 1;
    document.getElementById('itemNote').value = '';
    document.getElementById('btnDeleteItem').classList.add('hidden');
    const defaultAssignee = ['me', 'her', 'both', 'unassigned'].includes(ui.filter)
      ? ui.filter
      : 'me';
    setModalAssignee(defaultAssignee);
    renderCategorySelector('misc');
    openModal('itemModal');
    setTimeout(() => document.getElementById('itemName').focus(), 80);
  };

  const openEditItemModal = (itemId) => {
    const trip = getActiveTrip();
    const item = trip.items.find((i) => i.id === itemId);
    if (!item) return;
    document.getElementById('itemModalTitle').textContent = '编辑物品';
    document.getElementById('editItemId').value = item.id;
    document.getElementById('itemName').value = item.name;
    document.getElementById('itemQty').value = item.qty || 1;
    document.getElementById('itemNote').value = item.note || '';
    document.getElementById('btnDeleteItem').classList.remove('hidden');
    setModalAssignee(item.assignee);
    renderCategorySelector(item.category || 'misc');
    openModal('itemModal');
  };

  const openTripModal = (tripId = null, presetTemplateId = null) => {
    const select = document.getElementById('tripTemplateSelect');
    const allTemplates = getAllTemplates();
    select.innerHTML =
      `<option value="">空白清单（从零添加）</option>` +
      allTemplates
        .map((t) => `<option value="${t.id}">${escapeHtml(t.emoji)} ${escapeHtml(t.name)}（${t.items.length}件）</option>`)
        .join('');

    if (tripId) {
      const trip = state.trips.find((t) => t.id === tripId);
      if (!trip) return;
      document.getElementById('tripModalTitle').textContent = '编辑行程信息';
      document.getElementById('editTripId').value = trip.id;
      document.getElementById('tripEmoji').value = trip.emoji || '✈️';
      document.getElementById('tripName').value = trip.name;
      document.getElementById('tripDate').value = trip.date || '';
      document.getElementById('tripTemplateWrap').classList.add('hidden');
    } else {
      const tpl = presetTemplateId ? allTemplates.find((t) => t.id === presetTemplateId) : null;
      document.getElementById('tripModalTitle').textContent = '新建出行行程';
      document.getElementById('editTripId').value = '';
      document.getElementById('tripEmoji').value = tpl ? tpl.emoji : '✈️';
      document.getElementById('tripName').value = tpl ? tpl.name : '';
      document.getElementById('tripDate').value = '';
      document.getElementById('tripTemplateWrap').classList.remove('hidden');
      select.value = tpl ? tpl.id : '';
    }
    openModal('tripModal');
  };

  // 生成微信友好文本
  const buildWechatText = () => {
    const trip = getActiveTrip();
    const { meName, meEmoji, herName, herEmoji } = state.settings;
    const lines = [];
    lines.push(`${trip.emoji || '✈️'} ${trip.name} · 出行物品清单`);
    if (trip.date) lines.push(`📅 出发日期：${trip.date}`);
    lines.push('');

    const groups = [
      { key: 'me', title: `${meEmoji} ${meName}带` },
      { key: 'her', title: `${herEmoji} ${herName}带` },
      { key: 'both', title: '👫 各自都带' },
      { key: 'unassigned', title: '❓ 待认领' }
    ];

    groups.forEach((g) => {
      const list = trip.items.filter((i) => i.assignee === g.key);
      if (list.length === 0) return;
      lines.push(`【${g.title}（${list.length}件）】`);
      list.forEach((item) => {
        const qtyStr = item.qty > 1 ? ` ×${item.qty}` : '';
        const noteStr = item.note ? `（${item.note}）` : '';
        let status = '';
        if (item.assignee === 'both') {
          status = `[${item.checkedMe ? '✓' : '○'}${meName} / ${item.checkedHer ? '✓' : '○'}${herName}] `;
        } else {
          status = isItemDone(item) ? '✅ ' : '⬜ ';
        }
        lines.push(`${status}${item.name}${qtyStr}${noteStr}`);
      });
      lines.push('');
    });

    return lines.join('\n').trim();
  };

  const copyText = async (text, okMsg) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        showToast(okMsg);
        return;
      }
    } catch {
      // fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(okMsg);
    } catch {
      showToast('复制失败，请手动全选复制');
    }
    document.body.removeChild(ta);
  };

  const importTripData = (payload) => {
    if (!payload || !payload.name || !Array.isArray(payload.items)) {
      throw new Error('数据缺少行程名称或物品列表');
    }
    const importedTrip = {
      id: uid('trip'),
      name: String(payload.name).slice(0, 30),
      emoji: payload.emoji || '✈️',
      date: payload.date || '',
      createdAt: Date.now(),
      items: payload.items.map((it) => ({
        id: uid('item'),
        name: String(it.name || '未命名物品').slice(0, 40),
        category: CATEGORIES.some((c) => c.id === it.category) ? it.category : 'misc',
        assignee: ASSIGNEE_ORDER.includes(it.assignee) ? it.assignee : 'unassigned',
        qty: Math.max(1, Number(it.qty) || 1),
        note: String(it.note || '').slice(0, 60),
        checkedMe: Boolean(it.checkedMe),
        checkedHer: Boolean(it.checkedHer)
      }))
    };
    state.trips.unshift(importedTrip);
    state.activeTripId = importedTrip.id;
    saveState();
    renderAll();
    switchTab('list');
    closeAllModals();
    showToast(`已导入行程「${importedTrip.name}」`);
  };

  // 事件绑定
  const bindEvents = () => {
    // 底部导航
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // 顶部栏
    document.getElementById('btnTripSwitcher').addEventListener('click', () => switchTab('trips'));
    document.getElementById('btnSync').addEventListener('click', openSyncModal);
    document.getElementById('btnShare').addEventListener('click', () => {
      document.getElementById('importCodeInput').value = '';
      openModal('shareModal');
    });
    document.getElementById('btnSettings').addEventListener('click', () => {
      document.getElementById('meEmoji').value = state.settings.meEmoji;
      document.getElementById('meName').value = state.settings.meName;
      document.getElementById('herEmoji').value = state.settings.herEmoji;
      document.getElementById('herName').value = state.settings.herName;
      openModal('settingsModal');
    });

    // 进度卡片快捷操作
    document.querySelectorAll('.person-bar').forEach((el) => {
      el.addEventListener('click', () => {
        const target = el.dataset.quickFilter;
        setFilter(ui.filter === target ? 'all' : target);
      });
    });

    document.getElementById('unassignedBanner').addEventListener('click', () => {
      setFilter('unassigned');
    });

    document.getElementById('btnResetChecks').addEventListener('click', () => {
      const trip = getActiveTrip();
      if (!trip.items.some((i) => i.checkedMe || i.checkedHer)) {
        showToast('当前清单还没有已勾选的物品');
        return;
      }
      if (!confirm('要把当前行程所有物品重置为“未装包”吗？')) return;
      trip.items.forEach((i) => {
        i.checkedMe = false;
        i.checkedHer = false;
      });
      saveState();
      renderAll();
      showToast('已重置所有勾选状态');
    });

    document.getElementById('btnSaveAsTpl').addEventListener('click', () => {
      const trip = getActiveTrip();
      if (trip.items.length === 0) {
        showToast('当前清单是空的，先添加几件物品吧');
        return;
      }
      document.getElementById('templateModalTitle').textContent = '把当前清单存为模板';
      document.getElementById('templateSourceMode').value = 'current';
      document.getElementById('tplEmoji').value = trip.emoji || '✨';
      document.getElementById('tplName').value = `${trip.name}模板`;
      document.getElementById('tplDesc').value = `包含 ${trip.items.length} 件常用物品`;
      openModal('templateModal');
    });

    // 筛选与搜索
    document.getElementById('filterPills').addEventListener('click', (e) => {
      const pill = e.target.closest('.pill');
      if (!pill) return;
      setFilter(pill.dataset.filter);
    });

    document.getElementById('searchInput').addEventListener('input', (e) => {
      ui.search = e.target.value;
      renderPackingList();
    });

    document.getElementById('hidePackedToggle').addEventListener('change', (e) => {
      ui.hidePacked = e.target.checked;
      renderPackingList();
    });

    // 清单内交互（事件委托）
    document.getElementById('packingListContainer').addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const action = target.dataset.action;
      const itemId = target.dataset.id;
      const trip = getActiveTrip();
      const item = trip.items.find((i) => i.id === itemId);
      if (!item) return;

      if (action === 'toggle-single') {
        if (item.assignee === 'me') {
          item.checkedMe = !item.checkedMe;
        } else if (item.assignee === 'her') {
          item.checkedHer = !item.checkedHer;
        } else {
          const next = !(item.checkedMe || item.checkedHer);
          item.checkedMe = next;
          item.checkedHer = next;
        }
        saveState();
        renderProgress();
        renderPackingList();
        renderTrips();
      } else if (action === 'toggle-me') {
        item.checkedMe = !item.checkedMe;
        saveState();
        renderProgress();
        renderPackingList();
        renderTrips();
      } else if (action === 'toggle-her') {
        item.checkedHer = !item.checkedHer;
        saveState();
        renderProgress();
        renderPackingList();
        renderTrips();
      } else if (action === 'cycle-assignee') {
        const idx = ASSIGNEE_ORDER.indexOf(item.assignee);
        item.assignee = ASSIGNEE_ORDER[(idx + 1) % ASSIGNEE_ORDER.length];
        saveState();
        renderProgress();
        renderPackingList();
        showToast(`已改为：${getAssigneeLabel(item.assignee)}`);
      } else if (action === 'edit-item') {
        openEditItemModal(item.id);
      }
    });

    // 添加物品按钮 & 表单
    document.getElementById('fabAddItem').addEventListener('click', openAddItemModal);

    document.getElementById('assigneeSelector').addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      setModalAssignee(btn.dataset.assignee);
    });

    document.getElementById('categorySelector').addEventListener('click', (e) => {
      const btn = e.target.closest('.cat-btn');
      if (!btn) return;
      renderCategorySelector(btn.dataset.cat);
    });

    document.getElementById('qtyMinus').addEventListener('click', () => {
      const input = document.getElementById('itemQty');
      input.value = Math.max(1, (Number(input.value) || 1) - 1);
    });

    document.getElementById('qtyPlus').addEventListener('click', () => {
      const input = document.getElementById('itemQty');
      input.value = Math.min(99, (Number(input.value) || 1) + 1);
    });

    document.getElementById('itemForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const editId = document.getElementById('editItemId').value;
      const name = document.getElementById('itemName').value.trim();
      const qty = Math.max(1, Math.min(99, Number(document.getElementById('itemQty').value) || 1));
      const note = document.getElementById('itemNote').value.trim();
      if (!name) return;

      if (editId) {
        const item = trip.items.find((i) => i.id === editId);
        if (item) {
          item.name = name;
          item.assignee = ui.modalAssignee;
          item.category = ui.modalCategory;
          item.qty = qty;
          item.note = note;
        }
        showToast('物品已更新');
      } else {
        trip.items.push({
          id: uid('item'),
          name,
          assignee: ui.modalAssignee,
          category: ui.modalCategory,
          qty,
          note,
          checkedMe: false,
          checkedHer: false
        });
        showToast(`已添加「${name}」`);
      }
      saveState();
      renderAll();
      closeAllModals();
    });

    document.getElementById('btnDeleteItem').addEventListener('click', () => {
      const editId = document.getElementById('editItemId').value;
      if (!editId) return;
      const trip = getActiveTrip();
      trip.items = trip.items.filter((i) => i.id !== editId);
      saveState();
      renderAll();
      closeAllModals();
      showToast('已删除该物品');
    });

    // 模板库操作
    document.getElementById('btnNewTemplate').addEventListener('click', () => {
      document.getElementById('templateModalTitle').textContent = '把当前清单存为新模板';
      document.getElementById('templateSourceMode').value = 'current';
      const trip = getActiveTrip();
      document.getElementById('tplEmoji').value = trip.emoji || '✨';
      document.getElementById('tplName').value = '';
      document.getElementById('tplDesc').value = '';
      openModal('templateModal');
    });

    document.getElementById('templateForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const trip = getActiveTrip();
      const name = document.getElementById('tplName').value.trim();
      const emoji = document.getElementById('tplEmoji').value.trim() || '✨';
      const desc = document.getElementById('tplDesc').value.trim();
      if (!name) return;

      const tpl = {
        id: uid('tpl'),
        name,
        emoji,
        desc: desc || `自定义模板，含 ${trip.items.length} 件物品`,
        builtin: false,
        items: trip.items.map((i) => ({
          name: i.name,
          category: i.category,
          assignee: i.assignee,
          qty: i.qty,
          note: i.note
        }))
      };
      state.customTemplates.unshift(tpl);
      saveState();
      renderTemplates();
      closeAllModals();
      showToast(`已保存模板「${name}」`);
    });

    document.getElementById('templateGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tpl-action]');
      if (!btn) return;
      const action = btn.dataset.tplAction;
      const tplId = btn.dataset.tplId;
      const tpl = getAllTemplates().find((t) => t.id === tplId);
      if (!tpl) return;

      if (action === 'new-trip') {
        openTripModal(null, tpl.id);
      } else if (action === 'append') {
        const trip = getActiveTrip();
        const existingNames = new Set(trip.items.map((i) => i.name.trim().toLowerCase()));
        let added = 0;
        tpl.items.forEach((it) => {
          if (!existingNames.has(it.name.trim().toLowerCase())) {
            trip.items.push(...cloneTemplateItems([it]));
            added += 1;
          }
        });
        saveState();
        renderAll();
        switchTab('list');
        showToast(added > 0 ? `已追加 ${added} 件新物品到当前清单` : '模板里的物品当前清单都有啦');
      } else if (action === 'delete') {
        if (!confirm(`确定删除自定义模板「${tpl.name}」吗？`)) return;
        state.customTemplates = state.customTemplates.filter((t) => t.id !== tplId);
        saveState();
        renderTemplates();
        showToast('模板已删除');
      }
    });

    // 行程管理
    document.getElementById('btnNewTrip').addEventListener('click', () => openTripModal());

    document.getElementById('tripForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('editTripId').value;
      const name = document.getElementById('tripName').value.trim();
      const emoji = document.getElementById('tripEmoji').value.trim() || '✈️';
      const date = document.getElementById('tripDate').value;
      if (!name) return;

      if (editId) {
        const trip = state.trips.find((t) => t.id === editId);
        if (trip) {
          trip.name = name;
          trip.emoji = emoji;
          trip.date = date;
        }
        showToast('行程信息已更新');
      } else {
        const tplId = document.getElementById('tripTemplateSelect').value;
        const tpl = getAllTemplates().find((t) => t.id === tplId);
        const newTrip = {
          id: uid('trip'),
          name,
          emoji,
          date,
          createdAt: Date.now(),
          items: tpl ? cloneTemplateItems(tpl.items) : []
        };
        state.trips.unshift(newTrip);
        state.activeTripId = newTrip.id;
        switchTab('list');
        showToast(`已创建行程「${name}」`);
      }
      saveState();
      renderAll();
      closeAllModals();
    });

    document.getElementById('tripList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-trip-action]');
      if (!btn) return;
      const action = btn.dataset.tripAction;
      const tripId = btn.dataset.tripId;
      const trip = state.trips.find((t) => t.id === tripId);
      if (!trip) return;

      if (action === 'open' || action === 'switch') {
        state.activeTripId = trip.id;
        saveState();
        renderAll();
        switchTab('list');
      } else if (action === 'duplicate') {
        const copy = {
          id: uid('trip'),
          name: `${trip.name}（复用）`,
          emoji: trip.emoji,
          date: '',
          createdAt: Date.now(),
          items: cloneTemplateItems(trip.items)
        };
        state.trips.unshift(copy);
        state.activeTripId = copy.id;
        saveState();
        renderAll();
        switchTab('list');
        showToast('已复制清单并重置勾选状态');
      } else if (action === 'edit') {
        openTripModal(trip.id);
      } else if (action === 'delete') {
        if (state.trips.length <= 1) return;
        if (!confirm(`确定删除行程「${trip.name}」吗？`)) return;
        state.trips = state.trips.filter((t) => t.id !== tripId);
        if (state.activeTripId === tripId) {
          state.activeTripId = state.trips[0].id;
        }
        saveState();
        renderAll();
        showToast('行程已删除');
      }
    });

    // 分享与导入
    document.getElementById('btnCopyWechat').addEventListener('click', () => {
      copyText(buildWechatText(), '已复制微信清单，直接去粘贴吧');
    });

    document.getElementById('btnCopyCode').addEventListener('click', () => {
      const trip = getActiveTrip();
      const payload = {
        name: trip.name,
        emoji: trip.emoji,
        date: trip.date,
        items: trip.items.map(({ name, category, assignee, qty, note, checkedMe, checkedHer }) => ({
          name, category, assignee, qty, note, checkedMe, checkedHer
        }))
      };
      const code = encodeShareCode(payload);
      copyText(code, '已复制分享口令，发给对方即可导入');
    });

    document.getElementById('btnExportJson').addEventListener('click', () => {
      const trip = getActiveTrip();
      const blob = new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${trip.name}-出行清单.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出 JSON 文件');
    });

    document.getElementById('btnImportCode').addEventListener('click', () => {
      const raw = document.getElementById('importCodeInput').value;
      if (!raw.trim()) {
        showToast('请先粘贴分享口令');
        return;
      }
      try {
        const data = decodeShareCode(raw);
        importTripData(data);
      } catch (err) {
        showToast(err.message || '口令解析失败，请检查是否完整');
      }
    });

    document.getElementById('importJsonFile').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          importTripData(data);
        } catch {
          showToast('JSON 文件格式不正确');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // 设置保存
    document.getElementById('settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      state.settings.meEmoji = document.getElementById('meEmoji').value.trim() || '👦';
      state.settings.meName = document.getElementById('meName').value.trim() || '我';
      state.settings.herEmoji = document.getElementById('herEmoji').value.trim() || '👧';
      state.settings.herName = document.getElementById('herName').value.trim() || '女朋友';
      saveState();
      renderAll();
      closeAllModals();
      showToast('双人称呼已保存');
    });

    // 弹窗关闭
    document.getElementById('modalBackdrop').addEventListener('click', closeAllModals);
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', closeAllModals);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllModals();
    });

    // 云同步表单与操作
    document.getElementById('syncForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!window.CloudSync) return;
      const roomCode = document.getElementById('syncRoomCode').value.trim();
      const url = document.getElementById('syncUrl').value.trim();
      const anonKey = document.getElementById('syncKey').value.trim();
      try {
        const res = await window.CloudSync.connectRoom({ url, anonKey, roomCode, mode: 'auto' });
        refreshSyncModalUI();
        closeAllModals();
        showToast(
          res.action === 'pulled'
            ? `已加入房间「${res.roomCode}」并拉取云端清单`
            : `已创建房间「${res.roomCode}」并上传本机清单`
        );
      } catch (err) {
        showToast(err.message || '连接云端失败，请检查配置');
      }
    });

    document.getElementById('btnSyncPullNow').addEventListener('click', async () => {
      if (!window.CloudSync) return;
      const updated = await window.CloudSync.pullIfChanged(true);
      showToast(updated ? '已拉取云端最新清单' : '当前已是最新数据');
    });

    document.getElementById('btnSyncPushNow').addEventListener('click', async () => {
      if (!window.CloudSync) return;
      if (!confirm('确定用当前手机的数据覆盖云端房间吗？')) return;
      try {
        await window.CloudSync.pushNow(state);
        showToast('已用本机数据覆盖云端');
      } catch (err) {
        showToast(err.message || '上传失败');
      }
    });

    document.getElementById('btnSyncDisconnect').addEventListener('click', () => {
      if (!window.CloudSync) return;
      window.CloudSync.disconnect();
      refreshSyncModalUI();
      showToast('已退出云同步，转为仅本机保存');
    });
  };

  let lastSyncStatus = { status: 'offline', text: '未开启云同步' };

  const updateSyncStatusUI = (status, text) => {
    lastSyncStatus = { status, text };
    const pill = document.getElementById('btnSync');
    const pillText = document.getElementById('syncPillText');
    if (pill) {
      pill.className = `sync-pill ${status}`;
      pillText.textContent = status === 'connected' ? '已同步' : status === 'syncing' ? '同步中' : status === 'error' ? '异常' : '云同步';
    }
    const modalDot = document.getElementById('syncModalDot');
    const modalStatus = document.getElementById('syncModalStatus');
    if (modalDot && modalStatus) {
      modalDot.className = `sync-dot ${status}`;
      modalStatus.textContent =
        status === 'offline' ? '当前未开启云同步（数据仅保存在本机）' : text;
    }
  };

  const refreshSyncModalUI = () => {
    if (!window.CloudSync) return;
    const cfg = window.CloudSync.getConfig();
    document.getElementById('syncRoomCode').value = cfg.roomCode || '';
    document.getElementById('syncUrl').value = cfg.url || '';
    document.getElementById('syncKey').value = cfg.anonKey || '';
    const details = document.getElementById('syncServerDetails');
    if (window.CloudSync.hasDefaultServer() || (cfg.url && cfg.anonKey)) {
      details.removeAttribute('open');
    } else {
      details.setAttribute('open', '');
    }
    document.getElementById('syncDisconnectedActions').classList.toggle('hidden', cfg.enabled);
    document.getElementById('syncConnectedActions').classList.toggle('hidden', !cfg.enabled);
    updateSyncStatusUI(lastSyncStatus.status, lastSyncStatus.text);
  };

  const openSyncModal = () => {
    refreshSyncModalUI();
    openModal('syncModal');
  };

  const initCloudSync = () => {
    if (!window.CloudSync) return;
    window.CloudSync.init({
      getState: () => state,
      applyRemoteState: (remoteData) => {
        if (!remoteData || !Array.isArray(remoteData.trips) || remoteData.trips.length === 0) return;
        state = {
          settings: Object.assign(
            { meName: '我', meEmoji: '👦', herName: '女朋友', herEmoji: '👧' },
            remoteData.settings || {}
          ),
          trips: remoteData.trips,
          customTemplates: Array.isArray(remoteData.customTemplates) ? remoteData.customTemplates : [],
          activeTripId: remoteData.trips.some((t) => t.id === state.activeTripId)
            ? state.activeTripId
            : remoteData.activeTripId || remoteData.trips[0].id
        };
        saveState(true);
        renderAll();
      },
      onStatusChange: updateSyncStatusUI
    });
  };

  // 注册 PWA Service Worker（仅在 http/https 下启用，双击 file:// 打开无报错）
  const registerSW = () => {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  };

  bindEvents();
  renderAll();
  initCloudSync();
  registerSW();
})();
