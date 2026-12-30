/**
 * Cập nhật phần con của `el` cho khớp `html` mà giữ lại phần tử cũ: ảnh không phải nạp lại (không nháy), thanh máu chạy mượt.
 * Phần tử có `data-id` được ghép theo mã đó, đổi thứ tự hay sang cột khác thì phần tử được dời chỗ chứ không dựng lại.
 */
export function morph(el: Element, html: string) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const byId = new Map<string, Node>();
  for (const n of el.querySelectorAll<HTMLElement>('[data-id]')) byId.set(n.dataset.id!, n);
  children(el, tpl.content, byId);
}
const idOf = (n: Node | null) => (n instanceof HTMLElement ? n.dataset.id : undefined);

function children(have: Node, want: Node, byId: Map<string, Node>) {
  let at = have.firstChild;
  for (const w of [...want.childNodes]) {
    const id = idOf(w), old = id ? byId.get(id) : idOf(at) ? null : at;
    if (old && old.nodeName === w.nodeName) {
      if (old === at) at = at.nextSibling; else have.insertBefore(old, at);
      sync(old, w, byId);
    } else if (old && old === at) { at = at.nextSibling; have.replaceChild(w, old); } else have.insertBefore(w, at);
  }
  while (at) { const next = at.nextSibling; have.removeChild(at); at = next; }
}

function sync(have: Node, want: Node, byId: Map<string, Node>) {
  if (!(have instanceof Element) || !(want instanceof Element)) { if (have.nodeValue !== want.nodeValue) have.nodeValue = want.nodeValue; return; }
  for (const a of [...have.attributes]) if (!want.hasAttribute(a.name)) have.removeAttribute(a.name);
  for (const a of want.attributes) if (have.getAttribute(a.name) !== a.value) have.setAttribute(a.name, a.value);
  children(have, want, byId);
}
