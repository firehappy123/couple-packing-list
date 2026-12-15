// 轻量级 Supabase 云同步模块（零外部 SDK 依赖，纯 fetch REST API）
window.CloudSync = (() => {
  const SYNC_CFG_KEY = 'couple_packing_sync_cfg_v1';
  const CLIENT_ID_KEY = 'couple_packing_client_id_v1';

  // 已内置你的 Supabase 免费版配置，两人手机打开网页只需填同一个房间暗号即可同步
  const DEFAULT_SUPABASE_URL = 'https://mxhwtmhvvlxbsulfpaqi.supabase.co';
  const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_klcaoIT0nNNDDngp9UVhrg_IpsVaC0K';

  const normalizeUrl = (u) =>
    (u || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');

  const getClientId = () => {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = 'dev_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  };

  const clientId = getClientId();

  const loadConfig = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(SYNC_CFG_KEY) || '{}');
      return {
        url: normalizeUrl(saved.url || DEFAULT_SUPABASE_URL),
        anonKey: (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim(),
        roomCode: (saved.roomCode || '').trim(),
        enabled: Boolean(saved.enabled && (saved.url || DEFAULT_SUPABASE_URL) && (saved.anonKey || DEFAULT_SUPABASE_ANON_KEY) && saved.roomCode)
      };
    } catch {
      return {
        url: DEFAULT_SUPABASE_URL,
        anonKey: DEFAULT_SUPABASE_ANON_KEY,
        roomCode: '',
        enabled: false
      };
    }
  };

  let config = loadConfig();
  let lastKnownUpdatedAt = null;
  let pollTimer = null;
  let pushTimer = null;
  let isSyncing = false;
  let callbacks = {
    getState: () => null,
    applyRemoteState: () => {},
    onStatusChange: () => {}
  };

  const saveConfig = (next) => {
    config = Object.assign({}, config, next);
    config.url = normalizeUrl(config.url || DEFAULT_SUPABASE_URL);
    config.anonKey = (config.anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim();
    config.roomCode = (config.roomCode || '').trim();
    config.enabled = Boolean(config.enabled && config.url && config.anonKey && config.roomCode);
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(config));
  };

  const hasDefaultServer = () => Boolean(DEFAULT_SUPABASE_URL && DEFAULT_SUPABASE_ANON_KEY);

  const isConfigured = () => Boolean(config.url && config.anonKey);

  const getHeaders = (extra = {}) => {
    const headers = {
      apikey: config.anonKey,
      'Content-Type': 'application/json',
      ...extra
    };
    // 兼容旧版 JWT anon key；新版 sb_publishable_ 密钥仅需 apikey 请求头
    if (config.anonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${config.anonKey}`;
    }
    return headers;
  };

  const notifyStatus = (status, text) => {
    if (callbacks.onStatusChange) callbacks.onStatusChange(status, text);
  };

  const fetchRoomMeta = async () => {
    const endpoint = `${config.url}/rest/v1/packing_rooms?room_code=eq.${encodeURIComponent(config.roomCode)}&select=updated_at,updated_by`;
    const res = await fetch(endpoint, { headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return rows[0] || null;
  };

  const fetchRoomFull = async () => {
    const endpoint = `${config.url}/rest/v1/packing_rooms?room_code=eq.${encodeURIComponent(config.roomCode)}&select=room_code,data,updated_at,updated_by`;
    const res = await fetch(endpoint, { headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return rows[0] || null;
  };

  const pushNow = async (stateObj) => {
    if (!config.enabled || !isConfigured() || !config.roomCode) return false;
    const payload = stateObj || callbacks.getState();
    if (!payload) return false;

    const nowIso = new Date().toISOString();
    const endpoint = `${config.url}/rest/v1/packing_rooms?on_conflict=room_code`;
    isSyncing = true;
    notifyStatus('syncing', '正在同步...');
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
        body: JSON.stringify({
          room_code: config.roomCode,
          data: payload,
          updated_at: nowIso,
          updated_by: clientId
        })
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => '');
        throw new Error(`同步失败 (${res.status}) ${msg.slice(0, 60)}`);
      }
      const rows = await res.json().catch(() => []);
      lastKnownUpdatedAt = (rows[0] && rows[0].updated_at) || nowIso;
      notifyStatus('connected', `已同步 · ${config.roomCode}`);
      return true;
    } catch (err) {
      notifyStatus('error', '同步出错');
      throw err;
    } finally {
      isSyncing = false;
    }
  };

  const schedulePush = () => {
    if (!config.enabled) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => {
      pushNow().catch(() => {});
    }, 450);
  };

  const pullIfChanged = async (force = false) => {
    if (!config.enabled || !isConfigured() || !config.roomCode || isSyncing) return false;
    try {
      if (!force) {
        const meta = await fetchRoomMeta();
        if (!meta) return false;
        if (meta.updated_by === clientId && meta.updated_at === lastKnownUpdatedAt) {
          notifyStatus('connected', `已同步 · ${config.roomCode}`);
          return false;
        }
        if (lastKnownUpdatedAt && meta.updated_at === lastKnownUpdatedAt) {
          notifyStatus('connected', `已同步 · ${config.roomCode}`);
          return false;
        }
      }

      const full = await fetchRoomFull();
      if (!full || !full.data) return false;

      if (!force && full.updated_by === clientId) {
        lastKnownUpdatedAt = full.updated_at;
        notifyStatus('connected', `已同步 · ${config.roomCode}`);
        return false;
      }

      lastKnownUpdatedAt = full.updated_at;
      callbacks.applyRemoteState(full.data);
      notifyStatus('connected', `已同步 · ${config.roomCode}`);
      return true;
    } catch {
      notifyStatus('error', '云端连接异常');
      return false;
    }
  };

  // 加入/开启房间：若云端已有此暗号，则拉取（或按 mode 覆盖）；若没有则自动上传当前本机数据创建房间
  const connectRoom = async ({ url, anonKey, roomCode, mode = 'auto' }) => {
    const cleanUrl = normalizeUrl(url || DEFAULT_SUPABASE_URL);
    const cleanKey = (anonKey || DEFAULT_SUPABASE_ANON_KEY || '').trim();
    const cleanRoom = (roomCode || '').trim();

    if (!cleanUrl || !cleanKey) {
      throw new Error('请先填写 Supabase URL 和 Anon Key');
    }
    if (!cleanRoom) {
      throw new Error('请输入你们的专属房间暗号');
    }

    saveConfig({ url: cleanUrl, anonKey: cleanKey, roomCode: cleanRoom, enabled: true });
    notifyStatus('syncing', '连接云端中...');

    try {
      const existing = await fetchRoomFull();
      if (existing && existing.data && mode !== 'push') {
        lastKnownUpdatedAt = existing.updated_at;
        callbacks.applyRemoteState(existing.data);
        startPolling();
        notifyStatus('connected', `已同步 · ${config.roomCode}`);
        return { action: 'pulled', roomCode: cleanRoom };
      } else {
        await pushNow();
        startPolling();
        return { action: 'pushed', roomCode: cleanRoom };
      }
    } catch (err) {
      saveConfig({ enabled: false });
      stopPolling();
      notifyStatus('offline', '未开启云同步');
      throw err;
    }
  };

  const disconnect = () => {
    clearTimeout(pushTimer);
    stopPolling();
    saveConfig({ enabled: false });
    lastKnownUpdatedAt = null;
    notifyStatus('offline', '未开启云同步');
  };

  const startPolling = () => {
    stopPolling();
    if (!config.enabled) return;
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        pullIfChanged(false);
      }
    }, 4000);
  };

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const init = (opts) => {
    callbacks = Object.assign(callbacks, opts || {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && config.enabled) {
        pullIfChanged(false);
      }
    });
    if (config.enabled) {
      notifyStatus('syncing', '同步中...');
      pullIfChanged(true).then(() => startPolling());
    } else {
      notifyStatus('offline', '未开启云同步');
    }
  };

  return {
    init,
    getConfig: () => ({ ...config }),
    hasDefaultServer,
    connectRoom,
    disconnect,
    schedulePush,
    pushNow,
    pullIfChanged
  };
})();
