export const byId = (id) => document.getElementById(id);

/** Builds an element. Text always goes in as text, never as HTML. */
export function el(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else if (value === true) node.setAttribute(name, "");
    else if (value !== false && value != null) node.setAttribute(name, value);
  }
  node.append(...children.filter((child) => child != null));
  return node;
}

/** Writes text only when it differs, so scrubbing doesn't touch the DOM needlessly. */
export function setText(node, text) {
  if (node.textContent !== text) node.textContent = text;
}
