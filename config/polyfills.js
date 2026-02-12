
// Polyfill for DOMMatrix if it's missing (common issue in Node.js environments with pdfjs-dist)
if (typeof global.DOMMatrix === 'undefined') {
    global.DOMMatrix = class DOMMatrix {
        constructor(init) {
            this.a = 1; this.b = 0;
            this.c = 0; this.d = 1;
            this.e = 0; this.f = 0;
            if (init) {
                // minimal init support
                if (typeof init === 'string') {
                    // ignore parse
                } else if (Array.isArray(init)) {
                    this.a = init[0]; this.b = init[1];
                    this.c = init[2]; this.d = init[3];
                    this.e = init[4]; this.f = init[5];
                }
            }
        }
        multiply() { return this; }
        translate() { return this; }
        scale() { return this; }
        toString() { return 'matrix(1, 0, 0, 1, 0, 0)'; }
    };
}
