/** @jest-environment jsdom */
const fs = require('fs');
const path = require('path');
const { TextEncoder } = require('util');
global.TextEncoder = TextEncoder;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete window.LmjCore;
  jest.resetModules();
  const source = fs.readFileSync(path.join(__dirname, '../assets/js/auth-core.js'), 'utf8');
  // Load the real production module in jsdom; no browser UI is started.
  window.eval(source);
});

afterEach(() => jest.restoreAllMocks());
const core = () => window.LmjCore;

describe('FS-001 – Autentikasi Warga: validasi dan sesi', () => {
  test.each(['warga@mail.com', 'a.b@sub.domain.id', 'x@y.co'])(
    'menerima email valid %s', email => expect(core().okEmail(email)).toBe(true));
  test.each(['', 'warga', 'warga@', '@mail.com', 'warga@mail', 'war ga@mail.com'])(
    'menolak email tidak valid %s', email => expect(core().okEmail(email)).toBe(false));
  test.each(['0812345678', '0812345678901', '+6281234567890', '6281234567890', '0812-3456-7890', '0812 3456 7890'])(
    'menerima nomor WhatsApp %s', phone => expect(core().okPhone(phone)).toBe(true));
  test.each(['081234567', '08123456789012', '0712345678901', 'abcdefghij', ''])(
    'menolak nomor WhatsApp %s', phone => expect(core().okPhone(phone)).toBe(false));
  test.each(['Password1', 'abc12345'])(
    'menerima password yang mengandung huruf dan angka: %s', pw => expect(core().okPw(pw)).toBe(true));
  test.each(['short1', 'password', '12345678'])(
    'menolak password yang tidak memenuhi aturan: %s', pw => expect(core().okPw(pw)).toBe(false));
  test('menyimpan sesi sementara pada sessionStorage ketika remember=false', () => {
    core().setSession('warga-1', false);
    expect(sessionStorage.getItem(core().K.SESS)).toBe('warga-1');
    expect(localStorage.getItem(core().K.SESS)).toBeNull();
  });
  test('menyimpan sesi persisten pada localStorage ketika remember=true', () => {
    core().setSession('warga-2', true);
    expect(localStorage.getItem(core().K.SESS)).toBe('warga-2');
    expect(sessionStorage.getItem(core().K.SESS)).toBeNull();
  });
  test('menghapus sesi dari kedua storage saat logout', () => {
    sessionStorage.setItem(core().K.SESS, 'old');
    localStorage.setItem(core().K.SESS, 'old');
    core().clearSession();
    expect(sessionStorage.getItem(core().K.SESS)).toBeNull();
    expect(localStorage.getItem(core().K.SESS)).toBeNull();
  });
  test('mengambil akun berdasarkan id sesi', () => {
    core().store.set(core().K.USERS, [{id:'u1', name:'Warga'}]);
    core().setSession('u1', false);
    expect(core().user()).toEqual({id:'u1', name:'Warga'});
  });
  test('mengembalikan null jika sesi tidak cocok dengan akun', () => {
    core().setSession('missing', false);
    expect(core().user()).toBeNull();
  });
});

describe('FS-002 – Akun Saya: penyimpanan dan sanitasi data', () => {
  test('mengembalikan nilai default ketika key belum tersedia', () => {
    expect(core().store.get('not-found', [])).toEqual([]);
  });
  test('menyimpan dan membaca kembali objek JSON', () => {
    const value = {name:'Naira', phone:'081234567890'};
    core().store.set('profile', value);
    expect(core().store.get('profile', null)).toEqual(value);
  });
  test('mengembalikan default ketika data storage bukan JSON valid', () => {
    localStorage.setItem('broken', '{invalid');
    expect(core().store.get('broken', 'default')).toBe('default');
  });
  test('meloloskan karakter HTML berbahaya', () => {
    expect(core().esc('<script>"x" & \'y\'</script>')).toBe('&lt;script&gt;&quot;x&quot; &amp; &#039;y&#039;&lt;/script&gt;');
  });
  test('mengubah input non-string menjadi string sebelum escape', () => {
    expect(core().esc(123)).toBe('123');
  });
});

describe('FS-003 sampai FS-008 – fungsi inti yang dapat diuji terisolasi', () => {
  test('sid membaca sessionStorage lebih dahulu', () => {
    sessionStorage.setItem(core().K.SESS, 'session-id');
    localStorage.setItem(core().K.SESS, 'local-id');
    expect(core().sid()).toBe('session-id');
  });
  test('sid menggunakan localStorage sebagai fallback', () => {
    localStorage.setItem(core().K.SESS, 'persistent-id');
    expect(core().sid()).toBe('persistent-id');
  });
  test('users mengembalikan array kosong secara default', () => {
    expect(core().users()).toEqual([]);
  });
  test('msg menandai pesan sukses', () => {
    const el = document.createElement('div');
    core().msg(el, 'Berhasil', true);
    expect(el.textContent).toBe('Berhasil');
    expect(el.className).toBe('auth-msg ok');
  });
  test('msg menandai pesan error dan menghapus kelas ketika kosong', () => {
    const el = document.createElement('div');
    core().msg(el, 'Gagal');
    expect(el.className).toBe('auth-msg err');
    core().msg(el, '');
    expect(el.className).toBe('auth-msg');
  });
  test('newSalt menghasilkan 24 karakter heksadesimal', () => {
    // Stub: menyediakan sumber byte acak yang stabil untuk pengujian.
    const randomStub = jest.spyOn(crypto, 'getRandomValues').mockImplementation(bytes => {
      bytes.fill(15); return bytes;
    });
    expect(core().newSalt()).toBe('0f'.repeat(12));
    expect(randomStub).toHaveBeenCalledTimes(1);
  });
  test('hashPw memakai Web Crypto ketika tersedia', async () => {
    const digestMock = jest.fn().mockResolvedValue(new Uint8Array(32).buffer);
    const subtle = {digest: digestMock};
    Object.defineProperty(window, 'crypto', {configurable:true, value:{subtle, getRandomValues: crypto.getRandomValues.bind(crypto)}});
    await core().hashPw('Password1', 'salt');
    expect(digestMock).toHaveBeenCalledTimes(1);
    expect(digestMock).toHaveBeenCalledWith('SHA-256', expect.any(Uint8Array));
  });
});
