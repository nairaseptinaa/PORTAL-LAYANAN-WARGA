/**
 * Unit Test - assets/js/auth-core.js (LmjCore)
 * Fitur: Akun Warga (validasi data, hashing password, penyimpanan akun, dan sesi)
 *
 * Pola: Arrange - Act - Assert (AAA)
 * Test Double yang dipakai:
 *   - Fake : FakeStorage (localStorage/sessionStorage in-memory)
 *   - Stub : window.crypto dengan nilai tetap (getRandomValues & tanpa subtle)
 *   - Spy  : jest.spyOn pada setItem/removeItem FakeStorage
 *   - Mock : jest.fn() sebagai pengganti crypto.subtle.digest
 */
const nodeCrypto = require("node:crypto");

require("../assets/js/auth-core.js"); // mengisi window.LmjCore
const C = window.LmjCore;

/* ============================ TEST DOUBLE: FAKE ============================ */
class FakeStorage {
  constructor() { this.data = new Map(); }
  getItem(k) { return this.data.has(k) ? this.data.get(k) : null; }
  setItem(k, v) { this.data.set(k, String(v)); }
  removeItem(k) { this.data.delete(k); }
  clear() { this.data.clear(); }
}

const originalLocal = Object.getOwnPropertyDescriptor(window, "localStorage");
const originalSession = Object.getOwnPropertyDescriptor(window, "sessionStorage");
const originalCrypto = Object.getOwnPropertyDescriptor(window, "crypto");
let fakeLocal, fakeSession;

function useFakeStorage() {
  fakeLocal = new FakeStorage();
  fakeSession = new FakeStorage();
  Object.defineProperty(window, "localStorage", { value: fakeLocal, configurable: true });
  Object.defineProperty(window, "sessionStorage", { value: fakeSession, configurable: true });
}
function setCrypto(value) {
  Object.defineProperty(window, "crypto", { value, configurable: true, writable: true });
}

beforeEach(() => useFakeStorage());
afterEach(() => {
  jest.restoreAllMocks();
  if (originalLocal) Object.defineProperty(window, "localStorage", originalLocal);
  if (originalSession) Object.defineProperty(window, "sessionStorage", originalSession);
  if (originalCrypto) Object.defineProperty(window, "crypto", originalCrypto);
});

/* ================================ okEmail ================================= */
describe("okEmail", () => {
  test.each(["warga@mail.com", "a.b@sub.domain.id", "x@y.co"])(
    "menerima email valid: %s", (email) => {
      // Arrange & Act
      const result = C.okEmail(email);
      // Assert
      expect(result).toBe(true);
    });

  test.each(["", "warga", "warga@", "@mail.com", "warga@mail", "warga@mail.c", "war ga@mail.com"])(
    "menolak email tidak valid: '%s'", (email) => {
      const result = C.okEmail(email);
      expect(result).toBe(false);
    });
});

/* ================================ okPhone ================================= */
describe("okPhone", () => {
  test.each([
    ["0812345678", "08 + 8 digit (batas bawah 10 digit)"],
    ["0812345678901", "08 + 11 digit (batas atas 13 digit)"],
    ["+6281234567890", "format +628"],
    ["6281234567890", "format 628"],
    ["0812-3456-7890", "dengan tanda hubung"],
    ["0812 3456 7890", "dengan spasi"],
  ])("menerima nomor valid: %s (%s)", (phone) => {
    expect(C.okPhone(phone)).toBe(true);
  });

  test.each([
    ["081234567", "9 digit (di bawah batas)"],
    ["08123456789012", "14 digit (di atas batas)"],
    ["0712345678901", "tidak diawali 08/628/+628"],
    ["abcdefghijkl", "bukan angka"],
    ["", "kosong"],
  ])("menolak nomor tidak valid: '%s' (%s)", (phone) => {
    expect(C.okPhone(phone)).toBe(false);
  });
});

/* ================================== okPw ================================== */
describe("okPw", () => {
  test("menerima password 8 karakter berisi huruf dan angka", () => {
    expect(C.okPw("abcd1234")).toBe(true);
  });
  test("menolak password 7 karakter (batas bawah)", () => {
    expect(C.okPw("abcd123")).toBe(false);
  });
  test("menolak password tanpa angka", () => {
    expect(C.okPw("abcdefgh")).toBe(false);
  });
  test("menolak password tanpa huruf", () => {
    expect(C.okPw("12345678")).toBe(false);
  });
});

/* ======================================= esc ======================================= */
describe("esc", () => {
  test("meloloskan karakter HTML berbahaya", () => {
    const result = C.esc(`<img src="x" onerror='a()'> & </b>`);
    expect(result).toBe("&lt;img src=&quot;x&quot; onerror=&#039;a()&#039;&gt; &amp; &lt;/b&gt;");
  });
  test("mengubah non-string menjadi string", () => {
    expect(C.esc(123)).toBe("123");
  });
});

/* ================================ store (Fake) ================================ */
describe("store", () => {
  test("get mengembalikan nilai default saat kunci belum ada", () => {
    expect(C.store.get("tidak_ada", ["default"])).toEqual(["default"]);
  });
  test("set lalu get mengembalikan objek yang sama", () => {
    const data = { nama: "Nai", usia: 20 };
    C.store.set("k", data);
    expect(C.store.get("k", null)).toEqual(data);
  });
  test("get mengembalikan default saat isi bukan JSON valid", () => {
    fakeLocal.setItem("rusak", "{bukan json");
    expect(C.store.get("rusak", "fallback")).toBe("fallback");
  });
});

/* ======================== users() & user() (Fake) ========================= */
describe("users, sid, user", () => {
  test("users() mengembalikan array kosong jika belum ada akun", () => {
    expect(C.users()).toEqual([]);
  });
  test("user() mengembalikan null jika tidak ada sesi", () => {
    expect(C.user()).toBeNull();
  });
  test("user() mengembalikan akun yang cocok dengan id sesi", () => {
    C.store.set(C.K.USERS, [{ id: "u1", name: "A" }, { id: "u2", name: "B" }]);
    fakeSession.setItem(C.K.SESS, "u2");
    expect(C.user()).toEqual({ id: "u2", name: "B" });
  });
  test("user() mengembalikan null jika id sesi tidak ada di daftar akun", () => {
    C.store.set(C.K.USERS, [{ id: "u1" }]);
    fakeSession.setItem(C.K.SESS, "u999");
    expect(C.user()).toBeNull();
  });
  test("sid() membaca dari localStorage bila sessionStorage kosong", () => {
    fakeLocal.setItem(C.K.SESS, "u7");
    expect(C.sid()).toBe("u7");
  });
});

/* ===================== setSession / clearSession (Spy) ===================== */
describe("setSession & clearSession", () => {
  test("remember=false menyimpan sesi di sessionStorage saja", () => {
    // Arrange (Spy)
    const spyLocal = jest.spyOn(fakeLocal, "setItem");
    const spySession = jest.spyOn(fakeSession, "setItem");
    // Act
    C.setSession("u1", false);
    // Assert
    expect(spySession).toHaveBeenCalledWith(C.K.SESS, "u1");
    expect(spyLocal).not.toHaveBeenCalled();
  });

  test("remember=true menyimpan sesi di localStorage saja", () => {
    const spyLocal = jest.spyOn(fakeLocal, "setItem");
    const spySession = jest.spyOn(fakeSession, "setItem");
    C.setSession("u1", true);
    expect(spyLocal).toHaveBeenCalledWith(C.K.SESS, "u1");
    expect(spySession).not.toHaveBeenCalled();
  });

  test("setSession menghapus sesi lama di kedua storage lebih dulu", () => {
    fakeLocal.setItem(C.K.SESS, "lama");
    fakeSession.setItem(C.K.SESS, "lama");
    C.setSession("baru", false);
    expect(fakeLocal.getItem(C.K.SESS)).toBeNull();
    expect(fakeSession.getItem(C.K.SESS)).toBe("baru");
  });

  test("clearSession menghapus sesi dari kedua storage", () => {
    fakeLocal.setItem(C.K.SESS, "u1");
    fakeSession.setItem(C.K.SESS, "u1");
    const spyRemove = jest.spyOn(fakeSession, "removeItem");
    C.clearSession();
    expect(spyRemove).toHaveBeenCalledWith(C.K.SESS);
    expect(C.sid()).toBeNull();
  });
});

/* ==================================== go ==================================== */
describe("go", () => {
  test("mengalihkan lokasi memakai location.replace (diuji lewat hash agar tidak memicu navigasi penuh)", () => {
    // Arrange
    const target = "#masuk";
    // Act
    C.go(target);
    // Assert
    expect(window.location.hash).toBe("#masuk");
  });
});

/* ================================ newSalt (Stub) ================================ */
describe("newSalt", () => {
  test("menghasilkan 24 karakter hex dari 12 byte acak (crypto di-Stub)", () => {
    // Arrange: Stub getRandomValues -> byte tetap 0..11
    setCrypto({
      getRandomValues: (arr) => { arr.forEach((_, i) => { arr[i] = i; }); return arr; },
    });
    // Act
    const salt = C.newSalt();
    // Assert
    expect(salt).toBe("000102030405060708090a0b");
  });
});

/* ================================= hashPw ================================== */
describe("hashPw", () => {
  test("cabang crypto.subtle: hasil sama dengan SHA-256(salt+password)", async () => {
    // Arrange: crypto.subtle asli milik Node
    setCrypto(nodeCrypto.webcrypto);
    const expected = nodeCrypto.createHash("sha256").update("saltabc12345").digest("hex");
    // Act
    const result = await C.hashPw("abc12345", "salt");
    // Assert
    expect(result).toBe(expected);
    expect(result).toHaveLength(64);
  });

  test("cabang crypto.subtle: memanggil digest('SHA-256') tepat sekali (Mock)", async () => {
    // Arrange: Mock digest
    const digest = jest.fn().mockResolvedValue(new Uint8Array([0, 15, 255]).buffer);
    setCrypto({ subtle: { digest } });
    // Act
    const result = await C.hashPw("pw", "s");
    // Assert
    expect(digest).toHaveBeenCalledTimes(1);
    expect(digest.mock.calls[0][0]).toBe("SHA-256");
    expect(result).toBe("000fff");
  });

  test("cabang fallback (tanpa crypto.subtle): hash diawali 'x' dan deterministik", async () => {
    // Arrange: Stub crypto tanpa subtle
    setCrypto({});
    // Act
    const h1 = await C.hashPw("abc12345", "salt");
    const h2 = await C.hashPw("abc12345", "salt");
    // Assert
    expect(h1).toMatch(/^x\d+$/);
    expect(h1).toBe(h2);
  });

  test("cabang fallback: salt berbeda menghasilkan hash berbeda", async () => {
    setCrypto({});
    const h1 = await C.hashPw("abc12345", "salt1");
    const h2 = await C.hashPw("abc12345", "salt2");
    expect(h1).not.toBe(h2);
  });

  test("cabang fallback juga dipakai bila window.crypto tidak tersedia", async () => {
    setCrypto(undefined);
    const result = await C.hashPw("abc12345", "salt");
    expect(result).toMatch(/^x\d+$/);
  });
});

/* ==================================== msg ==================================== */
describe("msg", () => {
  const makeEl = () => document.createElement("p"); // elemen DOM nyata dari jsdom

  test("pesan sukses diberi kelas 'auth-msg ok'", () => {
    const el = makeEl();
    C.msg(el, "Berhasil", true);
    expect(el.textContent).toBe("Berhasil");
    expect(el.className).toBe("auth-msg ok");
  });
  test("pesan error diberi kelas 'auth-msg err'", () => {
    const el = makeEl();
    C.msg(el, "Gagal");
    expect(el.className).toBe("auth-msg err");
  });
  test("teks kosong mengosongkan pesan dan menghapus kelas status", () => {
    const el = makeEl();
    C.msg(el, "Gagal");
    C.msg(el, "");
    expect(el.textContent).toBe("");
    expect(el.className).toBe("auth-msg");
  });
});

/* ====================== Temuan defect terhadap TDS (RQ-001) ====================== */
describe("Known defects (sesuai requirement TDS) - test.failing lulus selama defect masih ada", () => {
  test.failing("[RQ-001] password 33 karakter seharusnya ditolak (maks. 32)", () => {
    const pw33 = "a1" + "x".repeat(31);
    expect(pw33).toHaveLength(33);
    expect(C.okPw(pw33)).toBe(false);
  });

  test.failing("[RQ-001] nomor 628 + 11 digit (14 digit) seharusnya ditolak (maks. 13 digit)", () => {
    expect(C.okPhone("62812345678901")).toBe(false);
  });
});
