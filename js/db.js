/*
 * db.js — 동화책 저장소 (IndexedDB)
 *
 * IndexedDB 는 브라우저 안에 있는 작은 데이터베이스예요.
 * 사진 파일(Blob)도 그대로 저장할 수 있어서, 페이지를 닫았다 열어도 책이 남아 있어요.
 * 저장된 책 한 권의 모양:
 *   { id, title, babyName, themeId, ageText, createdAt, photo(Blob 또는 null), pages: [{text, scene}] }
 */

const DB_NAME = 'baby-storybook';
const STORE = 'books';

// 데이터베이스를 엽니다. (처음이면 'books' 보관함을 만듭니다.)
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// 보관함에 한 번 접근하는 도우미. mode 는 'readonly'(읽기) 또는 'readwrite'(쓰기).
async function withStore(mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

// 모든 책 (최신순)
async function listBooks() {
  const books = await withStore('readonly', (s) => s.getAll());
  return books.sort((a, b) => b.createdAt - a.createdAt);
}

// 책 한 권 가져오기
function getBook(id) {
  return withStore('readonly', (s) => s.get(id));
}

// 새 책 저장하기 → 새 id 를 돌려줍니다.
function addBook(book) {
  return withStore('readwrite', (s) => s.add(book));
}

// 책 삭제하기 (사진도 같은 기록 안에 있어서 함께 지워집니다.)
function deleteBook(id) {
  return withStore('readwrite', (s) => s.delete(id));
}
