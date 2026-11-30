const COMBINING_MARKS = /[̀-ͯ]/g;

/** "Barbearia Vértice" -> "barbearia-vertice" */
export function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(COMBINING_MARKS, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
