// ES module providing a storage backend with LocalStorage default and optional Firebase support

const SUBJECTS = [
  "CHEM101",
  "MATH101",
  "CpE 101",
  "ENGG101",
  "PATHFIT101",
  "GEd 105 (RPH)",
  "GEd 108 (Art)",
  "GEd 104 (TCW)",
  "NSTP",
];

export { SUBJECTS };

export class Backend {
  constructor() {
    this.using = "local"; // 'local' | 'firebase'
    this.user = null; // { uid }
    this.adminUids = [];
    this.initialized = false;
    this._localKey = "assignment_tracker_items_v1";
  }

  async init() {
    // Try load firebase config; if not present, stay on local
    let configModule = null;
    try {
      configModule = await import("./firebase-config.js");
    } catch (err) {
      // no config; use local
      this.initialized = true;
      this.user = { uid: this._ensureLocalUserId() };
      return this;
    }

    const { firebaseConfig, ADMIN_UIDS = [] } = configModule || {};
    if (!firebaseConfig) {
      this.initialized = true;
      this.user = { uid: this._ensureLocalUserId() };
      return this;
    }

    try {
      const [appMod, authMod, dbMod] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js"),
        import("https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js"),
      ]);
      const { initializeApp } = appMod;
      const { getAuth, signInAnonymously, onAuthStateChanged } = authMod;
      const {
        getFirestore,
        collection,
        addDoc,
        getDocs,
        query,
        where,
        orderBy,
        deleteDoc,
        doc,
      } = dbMod;

      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db = getFirestore(app);

      this._fb = { auth, db, collection, addDoc, getDocs, query, where, orderBy, deleteDoc, doc };
      this.using = "firebase";
      this.adminUids = Array.isArray(ADMIN_UIDS) ? ADMIN_UIDS : [];

      await new Promise((resolve, reject) => {
        onAuthStateChanged(auth, async (user) => {
          if (user) {
            this.user = { uid: user.uid };
            this.initialized = true;
            resolve();
          } else {
            try {
              await signInAnonymously(auth);
            } catch (e) {
              reject(e);
            }
          }
        });
      });
    } catch (e) {
      console.warn("Firebase init failed, using local storage:", e);
      this.initialized = true;
      this.user = { uid: this._ensureLocalUserId() };
      this.using = "local";
    }
    return this;
  }

  isAdmin() {
    if (!this.user) return false;
    return this.adminUids.includes(this.user.uid);
  }

  _ensureLocalUserId() {
    const key = "assignment_tracker_local_uid";
    let uid = localStorage.getItem(key);
    if (!uid) {
      uid = `local_${crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)}`;
      localStorage.setItem(key, uid);
    }
    return uid;
  }

  async addAssignment({ subject, title, dueAt }) {
    const payload = {
      subject,
      title,
      dueAt, // ISO string
      status: "NOT_YET_DONE",
      createdBy: this.user?.uid || "anon",
      createdAt: new Date().toISOString(),
    };
    if (this.using === "firebase") {
      const { db, collection, addDoc } = this._fb;
      const col = collection(db, "assignments");
      const docRef = await addDoc(col, payload);
      return { id: docRef.id, ...payload };
    } else {
      const items = this._readLocal();
      const id = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const item = { id, ...payload };
      items.push(item);
      this._writeLocal(items);
      return item;
    }
  }

  async deleteAssignment(id) {
    if (this.using === "firebase") {
      const { db, deleteDoc, doc } = this._fb;
      await deleteDoc(doc(db, "assignments", id));
      return true;
    } else {
      const items = this._readLocal();
      const next = items.filter((x) => x.id !== id);
      this._writeLocal(next);
      return true;
    }
  }

  async listAssignments({ onlyNotDone = false, onlyMine = false } = {}) {
    if (this.using === "firebase") {
      const { db, getDocs, collection, query, where, orderBy } = this._fb;
      const col = collection(db, "assignments");
      const conds = [];
      if (onlyNotDone) conds.push(where("status", "==", "NOT_YET_DONE"));
      if (onlyMine && this.user?.uid) conds.push(where("createdBy", "==", this.user.uid));
      const q = conds.length > 0 ? query(col, ...conds, orderBy("dueAt", "asc")) : query(col, orderBy("dueAt", "asc"));
      const snap = await getDocs(q);
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      return items;
    } else {
      const items = this._readLocal();
      let res = items.slice();
      if (onlyNotDone) res = res.filter((x) => x.status === "NOT_YET_DONE");
      if (onlyMine && this.user?.uid) res = res.filter((x) => x.createdBy === this.user.uid);
      res.sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
      return res;
    }
  }

  _readLocal() {
    try {
      const raw = localStorage.getItem(this._localKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  _writeLocal(items) {
    localStorage.setItem(this._localKey, JSON.stringify(items));
    window.dispatchEvent(new Event("storage"));
  }
}

export async function createBackend() {
  const backend = new Backend();
  await backend.init();
  return backend;
}

