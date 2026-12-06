// Lead Catcher storage: IndexedDB on this device (leads with card thumbnails, and your own profile).
// Nothing leaves the device unless you export or share it.
window.LeadDB = (() => {
  const DB_NAME = "lead-catcher";
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("This browser has no IndexedDB, so leads can't be saved."));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("leads")) {
          const leads = db.createObjectStore("leads", { keyPath: "id" });
          leads.createIndex("createdAt", "createdAt");
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Could not open the lead database."));
    }).then(migrateFromLocalStorage);
    return dbPromise;
  }

  function run(store, mode, action) {
    return open().then(
      (db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(store, mode);
          const result = action(tx.objectStore(store));
          tx.oncomplete = () => resolve(result && "result" in result ? result.result : undefined);
          tx.onerror = () => reject(tx.error || new Error("Storage error"));
          tx.onabort = () => reject(tx.error || new Error("Storage is full or blocked"));
        })
    );
  }

  // Leads saved by the earlier localStorage build move into IndexedDB once.
  async function migrateFromLocalStorage(db) {
    let legacy = [];
    try {
      legacy = JSON.parse(localStorage.getItem("leads") || "[]");
    } catch {
      legacy = [];
    }
    if (!Array.isArray(legacy) || !legacy.length) return db;
    await new Promise((resolve, reject) => {
      const tx = db.transaction("leads", "readwrite");
      legacy.forEach((lead) => lead && lead.id && tx.objectStore("leads").put(lead));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    localStorage.removeItem("leads");
    return db;
  }

  return {
    allLeads: () => run("leads", "readonly", (s) => s.getAll()).then((rows) => rows || []),
    getLead: (id) => run("leads", "readonly", (s) => s.get(id)),
    putLead: (lead) => run("leads", "readwrite", (s) => s.put(lead)),
    deleteLead: (id) => run("leads", "readwrite", (s) => s.delete(id)),
    replaceAll: (leads) =>
      run("leads", "readwrite", (s) => {
        s.clear();
        leads.forEach((lead) => lead && lead.id && s.put(lead));
      }),
    getMeta: (key) => run("meta", "readonly", (s) => s.get(key)).then((row) => (row ? row.value : null)),
    setMeta: (key, value) => run("meta", "readwrite", (s) => s.put({ key, value })),
  };
})();
