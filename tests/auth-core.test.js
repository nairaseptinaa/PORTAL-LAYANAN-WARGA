
/** @jest-environment jsdom */

const { TextEncoder } = require('util');
global.TextEncoder = TextEncoder;

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  delete window.LmjCore;

  jest.resetModules();

  // Memuat modul produksi secara langsung agar coverage terukur.
  require('../assets/js/auth-core.js');
});

afterEach(() => {
  jest.restoreAllMocks();
});

const core = () => window.LmjCore;


// ======================================================
// FS-001 – AUTENTIKASI WARGA
// ======================================================

describe('FS-001 – Autentikasi Warga: validasi dan sesi', () => {

  test.each([
    'warga@mail.com',
    'a.b@sub.domain.id',
    'x@y.co'
  ])('menerima email valid %s', email => {
    expect(core().okEmail(email)).toBe(true);
  });

  test.each([
    '',
    'warga',
    'warga@',
    '@mail.com',
    'warga@mail',
    'war ga@mail.com'
  ])('menolak email tidak valid %s', email => {
    expect(core().okEmail(email)).toBe(false);
  });

  test.each([
    '0812345678',
    '0812345678901',
    '+6281234567890',
    '6281234567890',
    '0812-3456-7890',
    '0812 3456 7890'
  ])('menerima nomor WhatsApp %s', phone => {
    expect(core().okPhone(phone)).toBe(true);
  });

  test.each([
    '081234567',
    '08123456789012',
    '0712345678901',
    'abcdefghij',
    ''
  ])('menolak nomor WhatsApp %s', phone => {
    expect(core().okPhone(phone)).toBe(false);
  });

  test('memproses nomor WhatsApp bertipe angka', () => {
    expect(core().okPhone(81234567890)).toBe(false);
  });

  test.each([
    'Password1',
    'abc12345'
  ])('menerima password yang mengandung huruf dan angka: %s', pw => {
    expect(core().okPw(pw)).toBe(true);
  });

  test.each([
    'short1',
    'password',
    '12345678'
  ])('menolak password yang tidak memenuhi aturan: %s', pw => {
    expect(core().okPw(pw)).toBe(false);
  });

  test('menerima password tepat 8 karakter', () => {
    expect(core().okPw('abc12345')).toBe(true);
  });

  test('menolak password lebih dari 32 karakter', () => {
    expect(core().okPw('Password1234567890123456789012345')).toBe(false);
  });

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
    core().store.set(core().K.USERS, [
      { id: 'u1', name: 'Warga' }
    ]);

    core().setSession('u1', false);

    expect(core().user()).toEqual({
      id: 'u1',
      name: 'Warga'
    });
  });

  test('mengembalikan null jika sesi tidak cocok dengan akun', () => {
    core().setSession('missing', false);

    expect(core().user()).toBeNull();
  });

  test('mengembalikan null ketika tidak ada sesi login', () => {
    expect(core().user()).toBeNull();
  });

  test('mengembalikan null ketika sesi tersedia tetapi data akun kosong', () => {
    core().store.set(core().K.USERS, []);
    core().setSession('u1', false);

    expect(core().user()).toBeNull();
  });

});


// ======================================================
// FS-002 – AKUN SAYA
// ======================================================

describe('FS-002 – Akun Saya: penyimpanan dan sanitasi data', () => {

  test('mengembalikan nilai default ketika key belum tersedia', () => {
    expect(core().store.get('not-found', [])).toEqual([]);
  });

  test('menyimpan dan membaca kembali objek JSON', () => {
    const value = {
      name: 'Naira',
      phone: '081234567890'
    };

    core().store.set('profile', value);

    expect(core().store.get('profile', null)).toEqual(value);
  });

  test('mengembalikan default ketika data storage bukan JSON valid', () => {
    localStorage.setItem('broken', '{invalid');

    expect(core().store.get('broken', 'default')).toBe('default');
  });

  test('meloloskan karakter HTML berbahaya', () => {
    expect(
      core().esc('<script>"x" & \'y\'</script>')
    ).toBe(
      '&lt;script&gt;&quot;x&quot; &amp; &#039;y&#039;&lt;/script&gt;'
    );
  });

  test('mengubah input non-string menjadi string sebelum escape', () => {
    expect(core().esc(123)).toBe('123');
  });

});


// ======================================================
// FS-003 SAMPAI FS-008 – FUNGSI INTI
// ======================================================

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

  test('msg menghapus pesan ketika teks kosong dan status sukses', () => {
    const el = document.createElement('div');

    core().msg(el, '', true);

    expect(el.textContent).toBe('');
    expect(el.className).toBe('auth-msg');
  });

  test('newSalt menghasilkan 24 karakter heksadesimal', () => {
    const randomStub = jest
      .spyOn(crypto, 'getRandomValues')
      .mockImplementation(bytes => {
        bytes.fill(15);
        return bytes;
      });

    expect(core().newSalt()).toBe('0f'.repeat(12));
    expect(randomStub).toHaveBeenCalledTimes(1);
  });

  test('hashPw memakai Web Crypto ketika tersedia', async () => {
    const digestMock = jest
      .fn()
      .mockResolvedValue(new Uint8Array(32).buffer);

    const subtle = {
      digest: digestMock
    };

    Object.defineProperty(window, 'crypto', {
      configurable: true,
      value: {
        subtle,
        getRandomValues: crypto.getRandomValues.bind(crypto)
      }
    });

    await core().hashPw('Password1', 'salt');

    expect(digestMock).toHaveBeenCalledTimes(1);

    const [algorithm, payload] = digestMock.mock.calls[0];

    expect(algorithm).toBe('SHA-256');

    expect(Array.from(payload)).toEqual(
      Array.from(
        new TextEncoder().encode('saltPassword1')
      )
    );
  });

  test('hashPw menggunakan fallback ketika Web Crypto tidak tersedia', async () => {
    const originalCrypto = window.crypto;

    try {
      Object.defineProperty(window, 'crypto', {
        configurable: true,
        value: {}
      });

      const result = await core().hashPw('Password1', 'salt');

      let h = 5381;

      for (const c of 'saltPassword1') {
        h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
      }

      expect(result).toBe('x' + h);

    } finally {
      Object.defineProperty(window, 'crypto', {
        configurable: true,
        value: originalCrypto
      });
    }
  });

});
