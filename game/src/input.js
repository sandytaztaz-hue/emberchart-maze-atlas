// Keyboard + mouse input. Keys are tracked as held state plus a
// pressed-this-frame set; mouse position aims the lantern cone and
// clicks are queued with canvas coordinates for route charting and
// HUD buttons.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 360, down: false };
    this.clicks = [];
    this.anyInteraction = false;
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.held.has(k)) this.pressed.add(k);
      this.held.add(k);
      this.anyInteraction = true;
    });
    window.addEventListener('keyup', e => this.held.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('mousemove', e => {
      const p = this.toCanvas(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', e => {
      const p = this.toCanvas(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.mouse.down = true;
      this.clicks.push({ x: p.x, y: p.y });
      this.anyInteraction = true;
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  toCanvas(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (this.canvas.width / rect.width),
      y: (e.clientY - rect.top) * (this.canvas.height / rect.height),
    };
  }

  axis() {
    let x = 0, y = 0;
    if (this.held.has('a') || this.held.has('arrowleft')) x -= 1;
    if (this.held.has('d') || this.held.has('arrowright')) x += 1;
    if (this.held.has('w') || this.held.has('arrowup')) y -= 1;
    if (this.held.has('s') || this.held.has('arrowdown')) y += 1;
    if (x && y) { const inv = 1 / Math.SQRT2; x *= inv; y *= inv; }
    return { x, y };
  }

  wasPressed(key) { return this.pressed.has(key); }
  dashHeld() { return this.held.has('shift'); }

  endFrame() {
    this.pressed.clear();
    this.clicks.length = 0;
  }
}
