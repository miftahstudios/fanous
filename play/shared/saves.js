/**
 * Small localStorage wrapper. Never throws: private mode or a full quota just
 * means the game runs without saved records.
 */

export function createSaves(namespace = 'fanous') {
  const storageKey = `${namespace}.save.v1`;

  function readAll() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeAll(data) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  return {
    get(name, fallback = null) {
      const all = readAll();
      return Object.prototype.hasOwnProperty.call(all, name) ? all[name] : fallback;
    },
    set(name, value) {
      const all = readAll();
      all[name] = value;
      return writeAll(all);
    },
    patch(values) {
      const all = readAll();
      Object.assign(all, values);
      return writeAll(all);
    },
    all: readAll,
  };
}
