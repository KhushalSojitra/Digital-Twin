/**
 * Pictures of uploaded drawings, kept in the browser's database (IndexedDB). localStorage holds about 5 MB in total, a few
 * drawings at most; past that they disappeared on the next visit without a word.
 */
const open = () =>
  new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open('crystal-ball', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('drawings')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
let db: Promise<IDBDatabase> | null = null
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await (db ??= open())).transaction('drawings', mode)
  return new Promise((res, rej) => {
    const r = f(tx.objectStore('drawings'))
    tx.oncomplete = () => res(r.result)
    tx.onabort = tx.onerror = () => rej(tx.error)
  })
}
export const putPicture = (id: string, src: string) => run('readwrite', (s) => s.put(src, id)).then(() => undefined)
export const getPicture = (id: string) => run<string | undefined>('readonly', (s) => s.get(id))
export const dropPicture = (id: string) => run('readwrite', (s) => s.delete(id))
