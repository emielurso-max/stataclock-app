/* Versleuteling, compatibel met OwnTracks en de Pi (libsodium secretbox / PyNaCl).
   Sleutel = UTF-8-tekst aangevuld met nullen tot 32 bytes; data = base64(nonce(24) + cijfertekst). */
(function (root) {
  "use strict";
  function keyBytes(key) {
    const raw = new TextEncoder().encode(key || "");
    if (!raw.length || raw.length > 32) throw new Error("Sleutel moet 1..32 tekens zijn");
    const k = new Uint8Array(32);
    k.set(raw);
    return k;
  }
  function b64encode(u8) {
    let s = "";
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }
  function b64decode(str) {
    const s = atob(str);
    const u8 = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    return u8;
  }
  function seal(obj, key) {
    const nacl = root.nacl;
    const nonce = nacl.randomBytes(24);
    const box = nacl.secretbox(new TextEncoder().encode(JSON.stringify(obj)), nonce, keyBytes(key));
    const out = new Uint8Array(24 + box.length);
    out.set(nonce);
    out.set(box, 24);
    return { _type: "encrypted", data: b64encode(out) };
  }
  function open(data, key) {
    const nacl = root.nacl;
    const blob = b64decode(data);
    const plain = nacl.secretbox.open(blob.subarray(24), blob.subarray(0, 24), keyBytes(key));
    if (!plain) throw new Error("Ontsleutelen mislukt (verkeerde sleutel?)");
    return JSON.parse(new TextDecoder().decode(plain));
  }
  root.SCCrypto = { seal: seal, open: open };
})(typeof self !== "undefined" ? self : globalThis);
