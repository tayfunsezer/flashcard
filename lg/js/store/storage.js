(function (LG) {
  const STATE_KEY = 'lg.state';
  // The last table link, kept apart from lg.state so it never ends up in an exported progress file.
  const LINK_KEY = 'lg.sourceLink';
  const REPEAT_DATE_KEY = 'lg.repeatDate';
  // Verb forms fetched from Wiktionary, keyed by the verb as typed; never part of lg.state.
  const VERBCACHE_KEY = 'lg.verbcache';
  const LEMMACACHE_KEY = 'lg.lemmacache';
  const ROOT_KEY = 'lg.root';
  const TRANSLATE_KEY = 'lg.translate';
  const DRILL_KEY = 'lg.drill';
  // The Home filters, remembered until a new word list is loaded; never part of lg.state.
  const FILTERS_KEY = 'lg.filters';
  const RESET_WARNING = 'Saved progress could not be read and was reset. Import a backup in Settings if you have one.';
  const DB_NAME = 'lg';
  const STORE = 'dataset';
  const KEY = 'current';
  const HANDLE_KEY = 'handle';
  const DIR_KEY = 'repoDir';
  const READ_DIR_KEY = 'repoReadDir';
  const NOTES_KEY = 'notes';

  function loadState(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const raw = store.getItem(STATE_KEY);
      if (raw === null || raw === undefined) return { state: LG.state.defaultState(), warning: null };
      const parsed = JSON.parse(raw);
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('bad state');
      return { state: LG.state.withDefaults(parsed), warning: null };
    } catch (e) {
      return { state: LG.state.defaultState(), warning: RESET_WARNING };
    }
  }

  function saveState(state, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(STATE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadLink(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const v = store.getItem(LINK_KEY);
      return typeof v === 'string' ? v : '';
    } catch (e) {
      return '';
    }
  }

  function saveLink(url, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      if (url) store.setItem(LINK_KEY, url); else store.removeItem(LINK_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = globalThis.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function run(mode, fn) {
    const db = await openDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  async function saveDataset(ds) { await run('readwrite', (s) => s.put(ds, KEY)); }
  async function loadDataset() { const v = await run('readonly', (s) => s.get(KEY)); return v === undefined ? null : v; }
  async function clearDataset() { await run('readwrite', (s) => s.delete(KEY)); }
  // The last day picked on the Load screen's Repeat words card ('YYYY-MM-DD'), or '' when unset or not a date.
  function loadRepeatDate(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const v = store.getItem(REPEAT_DATE_KEY);
      return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
    } catch (e) {
      return '';
    }
  }

  function saveRepeatDate(date, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      if (date) store.setItem(REPEAT_DATE_KEY, date); else store.removeItem(REPEAT_DATE_KEY);
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadVerbCache(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const raw = store.getItem(VERBCACHE_KEY);
      if (!raw) return {};
      const v = JSON.parse(raw);
      return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) {
      return {};
    }
  }

  function saveVerbCache(cache, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(VERBCACHE_KEY, JSON.stringify(cache || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Roots found online (LG.lemma), keyed by the typed form; own key, never part of 'lg.state'.
  function loadLemmaCache(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const raw = store.getItem(LEMMACACHE_KEY);
      if (!raw) return {};
      const v = JSON.parse(raw);
      return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) {
      return {};
    }
  }

  function saveLemmaCache(cache, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(LEMMACACHE_KEY, JSON.stringify(cache || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Find root screen: which source answers first ('polimorf' = all word classes, 'sjp' = verbs only). Own key.
  function loadRoot(store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      const v = JSON.parse(store.getItem(ROOT_KEY));
      return { source: v && v.source === 'sjp' ? 'sjp' : 'polimorf' };
    } catch (e) {
      return { source: 'polimorf' };
    }
  }

  function saveRoot(pref, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(ROOT_KEY, JSON.stringify({ source: pref && pref.source === 'sjp' ? 'sjp' : 'polimorf' }));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Translate screen: the last language pair and the recent lookups (own key, never part of 'lg.state').
  function loadTranslate(store) {
    let raw = null;
    try {
      if (store === undefined) store = globalThis.localStorage;
      const text = store.getItem(TRANSLATE_KEY);
      raw = text ? JSON.parse(text) : null;
    } catch (e) {
      raw = null;
    }
    return LG.translate.withDefaults(raw);
  }

  function saveTranslate(value, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(TRANSLATE_KEY, JSON.stringify(value || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Verb drill: the last verbs and tense boxes (own key, never part of 'lg.state').
  function loadDrill(store) {
    let raw = null;
    try {
      if (store === undefined) store = globalThis.localStorage;
      const text = store.getItem(DRILL_KEY);
      raw = text ? JSON.parse(text) : null;
    } catch (e) {
      raw = null;
    }
    return LG.drill.withDefaults(raw);
  }

  function saveDrill(value, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(DRILL_KEY, JSON.stringify(value || {}));
      return true;
    } catch (e) {
      return false;
    }
  }

  // Anything missing or unusable loads as "not filtered".
  function loadFilters(store) {
    let raw = null;
    try {
      if (store === undefined) store = globalThis.localStorage;
      raw = JSON.parse(store.getItem(FILTERS_KEY));
    } catch (e) {
      raw = null;
    }
    const f = raw || {};
    const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
    const categories = Array.isArray(f.categories) ? f.categories.filter((c) => typeof c === 'string' && c) : [];
    return { dateFrom: day(f.dateFrom), dateTo: day(f.dateTo), categories };
  }

  function saveFilters(filters, store) {
    try {
      if (store === undefined) store = globalThis.localStorage;
      store.setItem(FILTERS_KEY, JSON.stringify(filters));
      return true;
    } catch (e) {
      return false;
    }
  }

  // The loaded file's FileSystemFileHandle (browsers that have one), kept beside the dataset for Refresh file.
  async function saveHandle(handle) { await run('readwrite', (s) => (handle ? s.put(handle, HANDLE_KEY) : s.delete(HANDLE_KEY))); }
  async function loadHandle() { const v = await run('readonly', (s) => s.get(HANDLE_KEY)); return v || null; }

  // The repeated-words folder (a FileSystemDirectoryHandle) chosen on the Export a day screen.
  async function saveDirHandle(handle) { await run('readwrite', (s) => (handle ? s.put(handle, DIR_KEY) : s.delete(DIR_KEY))); }
  async function loadDirHandle() { const v = await run('readonly', (s) => s.get(DIR_KEY)); return v || null; }
  // The folder the Load screen's Repeat words card reads from: its own choice, never Export a day's folder.
  async function saveReadDirHandle(handle) { await run('readwrite', (s) => (handle ? s.put(handle, READ_DIR_KEY) : s.delete(READ_DIR_KEY))); }
  async function loadReadDirHandle() { const v = await run('readonly', (s) => s.get(READ_DIR_KEY)); return v || null; }

  // Answers loaded from Claude (LG.claude notes), kept beside the dataset; never part of the progress export.
  async function saveNotes(notes) { await run('readwrite', (s) => s.put(notes, NOTES_KEY)); }
  async function loadNotes() { const v = await run('readonly', (s) => s.get(NOTES_KEY)); return v === undefined ? null : v; }

  LG.storage = { saveNotes, loadNotes, STATE_KEY, LINK_KEY, REPEAT_DATE_KEY, loadRepeatDate, saveRepeatDate, loadVerbCache, saveVerbCache, loadLemmaCache, saveLemmaCache, loadRoot, saveRoot, TRANSLATE_KEY, loadTranslate, saveTranslate, DRILL_KEY, loadDrill, saveDrill, FILTERS_KEY, loadFilters, saveFilters, loadState, saveState, loadLink, saveLink, saveDataset, loadDataset, clearDataset, saveHandle, loadHandle, saveDirHandle, loadDirHandle, saveReadDirHandle, loadReadDirHandle };
})(globalThis.LG = globalThis.LG || {});
