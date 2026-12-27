// firebase.js 의 원본. 고친 뒤에는 npm i firebase esbuild 를 하고 아래로 다시 묶는다.
// npx esbuild firebase.src.js --bundle --format=esm --minify --define:EMU=false --outfile=firebase.js
import {initializeApp} from 'firebase/app';
import {getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, connectAuthEmulator} from 'firebase/auth';
import {initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, getDocsFromServer, waitForPendingWrites, terminate, clearIndexedDbPersistence} from 'firebase/firestore';

export function open(cfg) {
  const app = initializeApp(cfg), auth = getAuth(app);
  const fs = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});
  if (EMU) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
    connectFirestoreEmulator(fs, '127.0.0.1', 8080);
  }
  // 기록은 모두 users/(내 계정)/ 아래에 둔다
  const root = () => 'users/' + auth.currentUser.uid + '/';
  const google = new GoogleAuthProvider();
  google.setCustomParameters({prompt: 'select_account'});
  return {
    user: async () => { await auth.authStateReady(); return auth.currentUser; },
    login: () => EMU && self.testToken ? signInWithCredential(auth, GoogleAuthProvider.credential(self.testToken)) : signInWithPopup(auth, google),
    watch: (c, f, bad) => onSnapshot(collection(fs, root() + c), {includeMetadataChanges: true}, f, bad),
    set: (p, v) => setDoc(doc(fs, root() + p), v),
    update: (p, v) => updateDoc(doc(fs, root() + p), v),
    del: p => deleteDoc(doc(fs, root() + p)),
    // ops: [[경로, 내용 또는 null(삭제)], ...]
    many: async ops => {
      const all = [];
      for (let i = 0; i < ops.length; i += 400) {
        const b = writeBatch(fs);
        for (const [p, v] of ops.slice(i, i + 400)) v ? b.set(doc(fs, root() + p), v) : b.delete(doc(fs, root() + p));
        all.push(b.commit());
      }
      await Promise.all(all);
    },
    read: async c => Object.fromEntries((await getDocsFromServer(collection(fs, root() + c))).docs.map(d => [d.id, d.data()])),
    flushed: () => waitForPendingWrites(fs),
    logout: async () => { await signOut(auth); await terminate(fs); await clearIndexedDbPersistence(fs).catch(() => {}); },
  };
}
