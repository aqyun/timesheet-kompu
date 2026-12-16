/* Data contoh bersama untuk mockup pegawai dan atasan. Disimpan di browser ini saja (localStorage).
   Tanpa NIP dan nama asli. Jam dalam menit sejak 00.00. */
(function(){
const KEY='lk_demo_v1';
const t=x=>{const [h,m]=x.split(':').map(Number);return h*60+m};
const foto='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="180"><rect width="240" height="180" fill="#cbd5e1"/><text x="120" y="96" font-family="sans-serif" font-size="14" text-anchor="middle" fill="#1e293b">Foto timestamp contoh</text></svg>');
function seed(){
  let nid=1;
  const E=(date,s,e,cat,d,st,extra={})=>({id:nid++,date,s:t(s),e:t(e),cat,d,st,rhk:0,u:'',url:'',files:[],ts:[],lembur:false,note:'',...extra});
  const events=[
    E('2026-12-01','08:00','12:00','utama','Penyusunan konten Reels awal Desember','disetujui',{rhk:0}),
    E('2026-12-01','13:00','16:30','utama','Edit video testimoni penerima rumah subsidi','disetujui'),
    E('2026-12-02','08:30','11:30','utama','Peliputan agenda pimpinan di lapangan','disetujui',{rhk:2}),
    E('2026-12-02','13:00','15:00','tambahan','Rekap pemberitaan harian','disetujui'),
    E('2026-12-02','15:00','16:00','manajerial','Rapat evaluasi mingguan tim','disetujui'),
    E('2026-12-04','08:00','11:00','utama','Desain carousel program rumah','disetujui',{rhk:1}),
    E('2026-12-04','13:00','17:00','utama','Produksi video penjelasan KPR FLPP','disetujui',{rhk:1}),
    E('2026-12-07','08:00','10:00','utama','Riset konten kampanye KPR','disetujui',{rhk:1}),
    E('2026-12-07','10:00','12:00','utama','Produksi infografik kuota FLPP','disetujui',{rhk:1}),
    E('2026-12-07','13:00','15:30','manajerial','Rapat koordinasi konten mingguan','disetujui'),
    E('2026-12-08','08:30','11:00','utama','Edit video Reels program 3 juta rumah','diajukan'),
    E('2026-12-08','13:00','16:00','utama','Lanjut edit video Reels program 3 juta rumah','diajukan'),
    E('2026-12-09','09:00','11:00','utama','Edit video','revisi',{note:'Uraian kurang spesifik. Sebutkan konten apa yang diedit.'}),
    E('2026-12-09','14:00','15:30','tambahan','Bantu dokumentasi acara','revisi',{note:'Mohon lampirkan tautan bukti dokumentasi.'}),
    E('2026-12-10','08:00','11:00','utama','Penulisan naskah video penjelasan subsidi','draf'),
    E('2026-12-10','13:00','15:45','utama','Revisi desain carousel Instagram','draf'),
    E('2026-12-11','08:00','10:00','utama','Edit video Reels program 3 juta rumah','diajukan'),
    E('2026-12-11','10:00','11:30','utama','Revisi infografik kuota KPR FLPP','draf'),
  ];
  // isian contoh November, semua sudah disetujui
  [['utama','Produksi konten Reels program rumah'],['utama','Peliputan kegiatan pimpinan'],['tambahan','Rekap pemberitaan harian'],['manajerial','Rapat koordinasi mingguan']].forEach((c,k)=>{
    for(let d=2;d<=30;d++){ const w=new Date(2026,10,d).getDay(); if(w%6===0||d%4!==k||d===18) continue;
      const ds='2026-11-'+String(d).padStart(2,'0');
      events.push(E(ds,'08:00','11:00',c[0],c[1],'disetujui',{rhk:k%3}),E(ds,'13:00','16:00','utama','Edit video dan desain konten','disetujui')); }
  });
  events.push(E('2026-12-02','16:00','19:00','utama','Siaga unggahan malam','disetujui',{lembur:true}),
    E('2026-12-04','17:00','19:00','utama','Liputan acara sore','disetujui',{lembur:true}));
  // ajuan rekan satu tim, hanya terlihat di halaman atasan
  const others=[
    E('2026-12-10','16:00','19:00','utama','Liputan konferensi pers sore','diajukan',{who:'Rekan A',u:'Foto dan video singkat',lembur:true,lj:3,pres:450,ts:[{name:'timestamp.jpg',src:foto}]}),
    E('2026-12-11','08:00','11:30','utama','Desain carousel Instagram','diajukan',{who:'Rekan A',u:'Program 3 juta rumah, 6 slide',url:'https://contoh.example/carousel'}),
    E('2026-12-10','08:00','14:00','utama','Balasan komentar dan unggahan','diajukan',{who:'Rekan F',u:'Instagram dan X'}),
    E('2026-12-11','13:00','15:00','tambahan','Bantu arsip foto kegiatan','diajukan',{who:'Rekan F'}),
  ];
  return {events,others,off:{},presensi:{'2026-12-02':450,'2026-12-04':450},nid};
}
const KK='lk_kantor_v1';
const kantorAwal=()=>({
  libur:{'2026-12-24':{jenis:'Cuti bersama',note:'contoh'},'2026-12-25':{jenis:'Libur nasional',note:'Hari Raya Natal'}},
  aturan:{masuk:450,pulang:960,pulangJumat:990,toleransi:60,maksLembur:4},
  pegawai:null, tim:null, log:[]
});
window.demo={
  kantor(){ try{const s=JSON.parse(localStorage.getItem(KK)); if(s&&s.libur) return s}catch(e){} return kantorAwal() },
  simpanKantor(s){ try{localStorage.setItem(KK,JSON.stringify(s)); return true}catch(e){return false} },
  load(){ try{const s=JSON.parse(localStorage.getItem(KEY)); if(s&&s.events&&s.others) return s}catch(e){} return seed() },
  save(s){ try{localStorage.setItem(KEY,JSON.stringify(s)); return true}catch(e){return false} },
  reset(){ localStorage.removeItem(KEY); localStorage.removeItem(KK) },
  onChange(f){ addEventListener('storage',e=>{if(e.key===KEY||e.key===KK||e.key===null)f()}); addEventListener('pageshow',e=>{if(e.persisted)f()}) }
};
})();
