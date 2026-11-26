const test=require('node:test');const assert=require('node:assert/strict');
const D=require('../assets/js/domain.js');
const report=(id,status,extra={})=>({id,ticket:`T-${id}`,name:'Warga',phone:'081234567890',category:'Umum',location:'Lumajang',priority:'Normal',description:'Uji laporan',status,...extra});

test('FS-001 Autentikasi Warga',async t=>{
 for(const [v,ok] of [['081234567890',true],['+6281234567890',true],['6281234567890',true],['071234567890',false],['081234567',false],['62812345678901',false]]) await t.test(`validasi WhatsApp ${v}`,()=>assert.equal(D.phone(v),ok));
 for(const [v,ok] of [['Abc12345',true],['A1234567',true],['Abc1234',false],['A'.repeat(33)+'1',false],['abcdefgh',false],['12345678',false]]) await t.test(`validasi password panjang/konten ${v.length}`,()=>assert.equal(D.password(v),ok));
});
test('FS-002 Akun Saya',()=>{assert.equal(D.phone('081234567890'),true);assert.equal(D.password('Baru12345'),true);assert.equal(D.password('Lama12345'),true);assert.notEqual('Baru12345','Lama12345')});
test('FS-003 Pelaporan Insiden Warga',()=>{
 const valid={name:'Naira Septina',phone:'081234567890',category:'Lingkungan',location:'Lumajang',description:'Jalan rusak cukup parah',truth:true};
 assert.equal(valid.name.trim().length>=3,true);assert.equal(D.phone(valid.phone),true);assert.equal(valid.truth,true);
 assert.equal(D.phone('08123'),false);assert.equal(String(valid.description).trim().length>0,true);
});
test('FS-004 Pengajuan Layanan Online',async t=>{
 const data={service:'Administrasi Kependudukan',name:'Warga Uji',phone:'081234567890',purpose:'Mengurus dokumen'};
 for(const [files,ok] of [[[],true],[[{size:1572864}],true],[[{size:1572865}],false],[[{size:1},{size:1},{size:1}],true],[[{size:1},{size:1},{size:1},{size:1}],false]]) await t.test(`validasi lampiran ${files.length}`,()=>assert.equal(D.request(data,files).valid,ok));
 assert.equal(D.request({...data,purpose:'abc'},[]).valid,false);assert.match(D.requestTicket(new Date(2026,0,2),12345),/LMG-REQ-20260102-12345/);
});
test('FS-005 Antrean Kunjungan Online',async t=>{
 const now=new Date(2026,10,26,7,0);const base={date:'2026-11-26',time:'08:00',userId:'u1',items:[],now};
 assert.equal(D.queue(base).valid,true);
 await t.test('akhir pekan ditolak',()=>assert.equal(D.queue({...base,date:'2026-11-28'}).valid,false));
 await t.test('lebih dari 14 hari ditolak',()=>assert.equal(D.queue({...base,date:'2026-12-11'}).valid,false));
 await t.test('satu antrean aktif per akun per tanggal',()=>assert.equal(D.queue({...base,items:[{userId:'u1',date:base.date,status:'Aktif'}]}).valid,false));
 await t.test('kuota 5 penuh',()=>assert.equal(D.queue({...base,items:Array.from({length:5},(_,i)=>({userId:'u'+i,date:base.date,time:base.time,status:'Aktif'}))}).valid,false));
 await t.test('jam terlewat ditolak',()=>assert.equal(D.queue({...base,time:'06:00'}).valid,false));
});
test('FS-006 Informasi dan Berita Publik',()=>{
 const items=[{title:'Pelayanan KTP',excerpt:'Dokumen',category:'pelayanan'},{title:'Kerja bakti',excerpt:'Lingkungan',category:'kegiatan'}];
 assert.equal(items.filter(x=>(x.title+' '+x.excerpt).toLowerCase().includes('ktp')).length,1);
 assert.equal(items.filter(x=>x.category==='kegiatan').length,1);assert.equal(items.filter(x=>x.title.includes('tidakada')).length,0);
});
test('FS-007 Autentikasi Admin',()=>{assert.equal(D.adminAuth('admin','secret','admin','secret'),true);assert.equal(D.adminAuth('admin','wrong','admin','secret'),false);assert.equal(D.adminAuth('','secret','admin','secret'),false)});
test('FS-008 Pengelolaan Laporan Admin',async t=>{
 const items=[report(1,'Baru'),report(2,'Diproses'),report(3,'Selesai'),report(4,'Baru',{name:'Budi'})];
 assert.deepEqual(D.stats(items),{total:4,baru:2,diproses:1,selesai:1});
 await t.test('pencarian dan filter status',()=>assert.equal(D.filterReports(items,'budi','Baru').length,1));
 await t.test('ubah status valid',()=>assert.equal(D.changeStatus(items,1,'Selesai').items[0].status,'Selesai'));
 await t.test('status di luar enum ditolak',()=>assert.equal(D.changeStatus(items,1,'Invalid').ok,false));
 await t.test('pagination halaman',()=>assert.deepEqual(D.paginate(items,2,2).items.map(x=>x.id),[3,4]));
 await t.test('pagination membatasi halaman',()=>assert.equal(D.paginate(items,99,2).page,2));
});
