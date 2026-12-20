import { useCallback, useEffect, useRef, useState } from "react";
import { getCloud } from "./firebase";

const GUEST_KEY = "cenalog_library_v1";
function readGuest() {
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function unpack(snapshot) {
  const result = {};
  snapshot.forEach((doc) => {
    try {
      const data = JSON.parse(doc.data().payload);
      if (data?.meta?.id) result[data.meta.id] = data;
    } catch { /* Ignore malformed records. */ }
  });
  return result;
}
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

export function useCloudSync(library, replaceLibrary) {
  const [status, setStatus] = useState("starting");
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState("");
  const [revision, setRevision] = useState(0);
  const session = useRef(null);
  const mode = useRef("starting");
  const changeStatus = useCallback((value) => { mode.current = value; setStatus(value); }, []);

  useEffect(() => {
    const warn = (event) => {
      if (session.current?.busy || session.current?.queue.size) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    let alive = true;
    let unsubscribeAuth;
    let generation = 0;
    changeStatus("starting");
    setMessage("");
    const dispose = () => {
      if (session.current) {
        session.current.closed = true;
        session.current.unsubscribe?.();
        session.current = null;
      }
    };
    const start = async () => {
      try {
        const cloud = await getCloud();
        if (!alive) return;
        const { auth, authSdk, dbSdk, db } = cloud;
        unsubscribeAuth = authSdk.onAuthStateChanged(auth, async (account) => {
          const current = ++generation;
          dispose();
          setUser(account);
          setMessage("");
          if (!account) {
            changeStatus("guest");
            replaceLibrary(readGuest());
            return;
          }
          changeStatus("loading");
          const col = dbSdk.collection(db, "users", account.uid, "titles");
          const s = { cloud, col, uid: account.uid, baseline: {}, queue: new Map(), busy: false, closed: false };
          session.current = s;
          s.refresh = async () => {
            const snap = await dbSdk.getDocsFromServer(col);
            if (s.closed || s.busy || s.queue.size) return;
            const data = unpack(snap);
            s.baseline = data;
            replaceLibrary(data);
          };
          s.flush = async () => {
            if (s.busy || s.closed) return;
            s.busy = true;
            changeStatus("saving");
            try {
              while (s.queue.size && !s.closed) {
                const [id, value] = s.queue.entries().next().value;
                const ref = dbSdk.doc(col, encodeURIComponent(id));
                if (value === null) await dbSdk.deleteDoc(ref);
                else await dbSdk.setDoc(ref, { payload: JSON.stringify(value), updatedAt: value.updatedAt || Date.now() });
                if (s.queue.get(id) === value) s.queue.delete(id);
              }
              if (!s.closed) { setMessage(""); changeStatus("ready"); }
            } catch {
              if (!s.closed) {
                setMessage("Não foi possível salvar na nuvem. Mantenha esta página aberta e tente novamente.");
                changeStatus("sync-error");
              }
            } finally {
              s.busy = false;
              if (!s.closed && !s.queue.size) s.refresh().catch(() => {});
            }
          };
          try {
            const snap = await dbSdk.getDocsFromServer(col);
            if (!alive || current !== generation) return;
            const data = unpack(snap);
            const guest = readGuest();
            const migrationKey = "cenalog_import_choice_" + account.uid;
            if (Object.keys(guest).length && !localStorage.getItem(migrationKey)) {
              const accept = window.confirm("Encontramos um diário neste navegador. Importar para esta conta? Em conflitos, será mantido o registro mais recente.");
              if (accept) {
                for (const [id, entry] of Object.entries(guest)) {
                  if (!data[id] || (entry.updatedAt || 0) > (data[id].updatedAt || 0)) {
                    await dbSdk.setDoc(dbSdk.doc(col, encodeURIComponent(id)), {
                      payload: JSON.stringify(entry), updatedAt: entry.updatedAt || Date.now(),
                    });
                    data[id] = entry;
                  }
                }
              }
              localStorage.setItem(migrationKey, "done");
            }
            if (!alive || current !== generation) return;
            s.baseline = data;
            replaceLibrary(data);
            changeStatus("ready");
            s.unsubscribe = dbSdk.onSnapshot(col, { includeMetadataChanges: true }, (snapshot) => {
              if (s.closed || s.busy || s.queue.size || snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
              const incoming = unpack(snapshot);
              if (!same(incoming, s.baseline)) {
                s.baseline = incoming;
                replaceLibrary(incoming);
              }
            }, () => {
              if (!s.closed) setMessage("A conexão em tempo real foi interrompida. Verifique sua conexão e reconecte.");
            });
          } catch {
            if (!alive || current !== generation) return;
            setMessage("Não foi possível abrir o diário na nuvem. Confira a conexão e as regras do Firestore.");
            changeStatus("load-error");
          }
        });
      } catch {
        if (!alive) return;
        setMessage("Firebase indisponível. Seu diário local continua disponível.");
        changeStatus("offline");
        replaceLibrary(readGuest());
      }
    };
    start();
    return () => { alive = false; generation++; unsubscribeAuth?.(); dispose(); };
  }, [revision, replaceLibrary, changeStatus]);

  useEffect(() => {
    if (mode.current === "guest" || mode.current === "offline") {
      try { localStorage.setItem(GUEST_KEY, JSON.stringify(library)); } catch { setMessage("Não foi possível salvar neste navegador."); }
      return;
    }
    const s = session.current;
    if (!s || !["ready", "saving", "sync-error"].includes(mode.current)) return;
    const previous = s.baseline;
    for (const id of new Set([...Object.keys(previous), ...Object.keys(library)])) {
      if (!same(previous[id], library[id])) s.queue.set(id, library[id] || null);
    }
    s.baseline = library;
    if (s.queue.size) s.flush();
  }, [library]);

  const login = useCallback(async () => {
    try {
      const { auth, authSdk } = await getCloud();
      await authSdk.signInWithPopup(auth, new authSdk.GoogleAuthProvider());
    } catch (error) {
      setMessage(error.code === "auth/popup-closed-by-user" ? "Login cancelado." : "Não foi possível entrar. Confira o domínio autorizado e se pop-ups estão permitidos.");
    }
  }, []);
  const logout = useCallback(async () => {
    if (session.current?.busy || session.current?.queue.size) {
      setMessage("Salve as alterações pendentes antes de sair.");
      return;
    }
    try { const { auth, authSdk } = await getCloud(); await authSdk.signOut(auth); }
    catch { setMessage("Não foi possível sair. Tente novamente."); }
  }, []);
  const retry = useCallback(() => {
    if (session.current?.queue.size) session.current.flush();
    else setRevision((n) => n + 1);
  }, []);
  return { status, user, message, login, logout, retry };
}
