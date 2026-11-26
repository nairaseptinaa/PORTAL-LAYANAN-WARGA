/* Pure business rules shared by UI and automated tests. */
(function(root){
  const phone = value => { const v=String(value||'').replace(/[\s-]/g,''); return /^(08\d{8,11}|628\d{8,10}|\+628\d{8,10})$/.test(v); };
  const password = value => typeof value==='string' && value.length>=8 && value.length<=32 && /[A-Za-z]/.test(value) && /\d/.test(value);
  const request = (data, files=[]) => {
    const errors=[];
    if(!data.service) errors.push('Layanan wajib dipilih.');
    if(String(data.name||'').trim().length<3) errors.push('Nama minimal 3 karakter.');
    if(!phone(data.phone)) errors.push('Nomor WhatsApp tidak valid.');
    if(String(data.purpose||'').trim().length<5) errors.push('Keperluan minimal 5 karakter.');
    if(files.length>3) errors.push('Maksimal 3 dokumen.');
    if(files.some(f=>f.size>1572864)) errors.push('Ukuran setiap dokumen maksimal 1,5 MB.');
    return {valid:errors.length===0,errors};
  };
  const requestTicket = (date=new Date(), random=Math.floor(Math.random()*90000)+10000) => `LMG-REQ-${date.getFullYear()}${String(date.getMonth()+1).padStart(2,'0')}${String(date.getDate()).padStart(2,'0')}-${random}`;
  const queue = ({date,time,userId,items=[],now=new Date(),capacity=5}) => {
    if(!date||!time||!userId) return {valid:false,reason:'Lengkapi layanan, tanggal, dan jam.'};
    const d=new Date(date+'T00:00:00'); const today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    const delta=Math.round((d-today)/86400000);
    if(delta<0||delta>14||d.getDay()===0||d.getDay()===6) return {valid:false,reason:'Tanggal harus hari ini sampai 14 hari ke depan dan Senin–Jumat.'};
    if(items.some(x=>x.userId===userId&&x.date===date&&x.status==='Aktif')) return {valid:false,reason:'Akun sudah memiliki antrean aktif pada tanggal tersebut.'};
    if(items.filter(x=>x.date===date&&x.time===time&&x.status==='Aktif').length>=capacity) return {valid:false,reason:'Kuota jam layanan sudah penuh.'};
    if(delta===0){const [h,m]=time.split(':').map(Number);if(h<now.getHours()||(h===now.getHours()&&m<=now.getMinutes()))return {valid:false,reason:'Jam layanan sudah lewat.'};}
    return {valid:true};
  };
  const filterReports=(items,term='',status='semua')=>items.filter(x=>{
    const hay=[x.ticket,x.name,x.phone,x.category,x.location,x.priority,x.status,x.description].join(' ').toLowerCase();
    return hay.includes(String(term).trim().toLowerCase())&&(status==='semua'||x.status===status);
  });
  const stats=items=>({total:items.length,baru:items.filter(x=>x.status==='Baru').length,diproses:items.filter(x=>x.status==='Diproses').length,selesai:items.filter(x=>x.status==='Selesai').length});
  const changeStatus=(items,id,status)=>{if(!['Baru','Diproses','Selesai'].includes(status))return {ok:false,items};const next=items.map(x=>x.id===id?{...x,status}:x);return {ok:next.some(x=>x.id===id),items:next};};
  const paginate=(items,page,size)=>{const n=size===Infinity?items.length:Math.max(1,Number(size)||5);const pages=Math.max(1,Math.ceil(items.length/n));const p=Math.min(Math.max(1,Number(page)||1),pages);return {items:size===Infinity?items:items.slice((p-1)*n,p*n),page:p,totalPages:pages,start:items.length?(p-1)*n+1:0,end:Math.min(p*n,items.length)};};
  const adminAuth=(username,password,expectedUsername,expectedPassword)=>Boolean(username&&password&&username===expectedUsername&&password===expectedPassword);
  const api={phone,password,request,requestTicket,queue,filterReports,stats,changeStatus,paginate,adminAuth};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  root.LmjDomain=api;
})(typeof window!=='undefined'?window:globalThis);
