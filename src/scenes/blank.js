// A page that isn't written yet: room, and nothing in it.
export default {
  label: "Empty memory",
  steps: [{ say: "The space exists, but nothing has been written to it yet." }],
  draw(pen) {
    const { W, H } = pen;
    const cols = Math.max(6, Math.round(W / 92));
    const u = W / cols;
    const rows = Math.max(1, Math.floor(H / u));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      pen.cell(c * u, r * u, u + 1, u + 1, { of: "dim", own: 0, text: "?", size: u * 0.3, dash: true, alpha: 0.85 });
    }
  },
};
