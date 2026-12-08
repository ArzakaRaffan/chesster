// Two languages, no keys: L('teks', 'text') or L({ id, en }). Default Indonesian.
let cur = 'id';
export const lang = () => cur;
export function setLang(l) {
  cur = l === 'en' ? 'en' : 'id';
  if (typeof document !== 'undefined') document.documentElement.lang = cur;
}
export function L(id, en) {
  if (id && typeof id === 'object') return id[cur] ?? id.id;
  return cur === 'en' && en !== undefined ? en : id;
}
