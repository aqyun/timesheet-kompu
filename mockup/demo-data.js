/* Data contoh bersama untuk mockup pegawai dan atasan. Disimpan di browser ini saja (localStorage).
   Tanpa NIP dan nama asli. Jam dalam menit sejak 00.00. */
(function(){
const KEY='lk_demo_v2';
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
    E('2026-12-08','08:30','11:00','utama','Edit video Reels program 3 juta rumah','diajukan',{url:'https://contoh.example/reels-3-juta',kendala:'Bahan video dari lapangan baru masuk siang.'}),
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
    E('2026-12-11','08:00','11:30','utama','Desain carousel Instagram','diajukan',{who:'Rekan A',u:'Program 3 juta rumah, 6 slide',kendala:'Data angka program masih menunggu konfirmasi unit teknis.',url:'https://contoh.example/carousel'}),
    E('2026-12-10','08:00','14:00','utama','Balasan komentar dan unggahan','diajukan',{who:'Rekan F',u:'Instagram dan X'}),
    E('2026-12-11','13:00','15:00','tambahan','Bantu arsip foto kegiatan','diajukan',{who:'Rekan F'}),
  ];
  [['Rekan B','Liputan peninjauan rusun'],['Ketua Tim Contoh','Review konten pekanan'],['Ketua Tim 2','Susun jadwal liputan'],['Rekan S','Rekap surat masuk'],['Kasubbag TU Contoh','Verifikasi administrasi bulanan'],['Kabag PPP Contoh','Koordinasi liputan akhir tahun'],['Kabag PDHM Contoh','Rencana hubungan media Januari']]
    .forEach(([who,d])=>others.push(E('2026-12-10','09:00','11:00','manajerial',d,'diajukan',{who})));
  return {events,others,off:{},presensi:{'2026-12-02':450,'2026-12-04':450},nid};
}
const KK='lk_kantor_v1';
const kantorAwal=()=>({
  libur:{'2026-12-24':{jenis:'Cuti bersama',note:'contoh'},'2026-12-25':{jenis:'Libur nasional',note:'Hari Raya Natal'}},
  aturan:{masuk:450,pulang:960,pulangJumat:990,toleransi:60,maksLembur:4},
  pegawai:null, tim:null, log:[]
});
/* jam contoh 1-11 Des: [biasa+lembur] per hari; tanggal lain dibuat tetap dari nama dan tanggal */
const DES=[1,2,3,4,5,6,7,8,9,10,11];
const JAMDES={'Pegawai Contoh':'7.5 7.5+3 0 7+2 0 0 6.5 5.5 3.5 6 3.5','Rekan A':'7.5 7.5 7.5 7.5 0 0 7.5+1 7.5 8 7.5 7.5','Rekan B':'5+3 4+4 6 5+4 0+6 0+4 5 4+4 6 5+3 4',
  'Rekan C':'6 6 7 5 0 0 6 7 6 5 6','Rekan D':'7+2 7+3 7+1 7 0+5 0 7+2 7+3 7 7+2 7','Rekan E':'7.5 7.5 7.5 7.5 0 0 7.5 7.5 7.5 7.5 7.5','Rekan F':'5+2 4.5+2 5+1 4+2 0 0 5+2 5 4.5+2 5+2 4','Rekan G':'7 4 0 6 0 0 5 7 6 4 5'};
const CUTI={'Rekan G':{'2026-12-03':'Cuti: urusan keluarga'},'Rekan H':{'2026-12-07':'Sakit'},'Rekan J':{'2026-12-08':'Cuti','2026-12-09':'Cuti'},'Rekan M':{'2026-11-20':'Cuti'},'Rekan Q':{'2026-11-06':'Sakit'}};
const acak=s=>{let h=2166136261;for(const c of s) h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296};
/* [tim, bagian, anggota] */
const TIM=(()=>{const PPP='Bagian PPP', PDHM='Bagian PDHM';
return [
 ['Media Sosial',PPP,['Pegawai Contoh','Rekan A','Rekan F','Rekan G']],
 ['Peliputan dan Publikasi',PPP,['Rekan B','Rekan D','Rekan H']],
 ['PPID',PPP,['Rekan C','Rekan N']],
 ['Pelayanan Publik',PPP,['Rekan O','Rekan P']],
 ['Hubungan Media',PDHM,['Rekan I','Rekan J']],
 ['Strategi Komunikasi dan Monitoring',PDHM,['Rekan E','Rekan K']],
 ['Hubungan Antar Lembaga',PDHM,['Rekan Q','Rekan R']],
 ['Dokumentasi dan Jabatan Fungsional',PDHM,['Rekan L','Rekan M']],
 ['Subbag Tata Usaha','Tata Usaha',['Rekan S','Rekan T','Rekan U']],
];
})();
const KL='lk_laporan_v2';
window.demo={
  TIM,
  /* langsung = bawahan langsung; semua = boleh diputuskan (intervensi). Kabag sampai staf, Kepala Biro sampai ketua tim. */
  lingkup(peran){
    const tim=b=>TIM.filter(t=>t[1]===b), ketua=t=>TIM.indexOf(t)===0?'Ketua Tim Contoh':'Ketua Tim '+(TIM.indexOf(t)+1);
    const tu=tim('Tata Usaha')[0][2], ppp=tim('Bagian PPP'), pdhm=tim('Bagian PDHM');
    const L={atasan:[TIM[0][2],[]], kasubbag:[tu,[]],
      kabag:[[...ppp.map(ketua),'Kasubbag TU Contoh'],[...ppp.flatMap(t=>t[2]),...tu]],
      pimpinan:[['Kabag PPP Contoh','Kabag PDHM Contoh'],[...ppp.map(ketua),...pdhm.map(ketua),'Kasubbag TU Contoh']]}[peran];
    return L?{langsung:L[0],semua:[...L[0],...L[1]]}:null;
  },
  /* output yang disertakan: bukti di kegiatan, ditambah contoh */
  output(nama,a,b){ const d=this.load(), judul=['Desain infografik','Video pendek','Naskah siaran pers','Foto kegiatan','Rangkuman isu media','Unggahan media sosial'];
    const asli=(nama==='Pegawai Contoh'?d.events:d.others.filter(x=>x.who===nama)).filter(x=>x.st!=='draf'&&x.date>=a&&x.date<=b&&(x.url||x.files.length))
      .map(x=>({t:x.date,judul:x.d,url:x.url||x.files.map(f=>f.name).join(', ')}));
    const contoh=this.hari(a,b).filter(t=>this.jam(nama,t)[0]&&acak(nama+t+'o')<.6).map(t=>({t,judul:judul[Math.floor(acak(t+nama+'j')*judul.length)],url:''}));
    return [...asli,...contoh].sort((x,y)=>x.t.localeCompare(y.t)) },
  /* kendala yang ditulis pegawai di kegiatannya, pada rentang tanggal */
  kendala(nama,a,b){ const d=this.load();
    return [...d.events.map(x=>({...x,who:'Pegawai Contoh'})),...d.others].filter(x=>x.who===nama&&x.kendala&&x.st!=='draf'&&x.date>=a&&x.date<=b)
      .sort((x,y)=>x.date.localeCompare(y.date)).map(x=>+x.date.slice(8)+'/'+(+x.date.slice(5,7))+': '+x.kendala).join('\n') },
  laporan(){ try{const s=JSON.parse(localStorage.getItem(KL)); if(s) return s}catch(e){} return {} },
  simpanLaporan(s){ try{localStorage.setItem(KL,JSON.stringify(s)); return true}catch(e){return false} },
  awalData:'2026-10-01', hariIni:'2026-12-11',
  hari(a,b){ const l=[]; for(let d=new Date(a+'T12:00');l.length<400;d.setDate(d.getDate()+1)){const s=d.toISOString().slice(0,10); if(s>b) break; l.push(s)} return l },
  kerja(t){ return new Date(t+'T12:00').getDay()%6!==0 },
  /* libur kantor, cuti contoh, dan isian pegawai sendiri */
  cuti(nama){ const o={}; const k=this.kantor().libur; for(const t in k) o[t]=k[t].jenis; Object.assign(o,CUTI[nama]||{});
    if(nama==='Pegawai Contoh') for(const [t,v] of Object.entries(this.load().off||{})) o[t]=v.jenis+(v.note?': '+v.note:''); return o },
  jam(nama,t){
    const i=t.startsWith('2026-12-')?DES.indexOf(+t.slice(8)):-1;
    if(i>=0&&JAMDES[nama]) return JAMDES[nama].split(' ')[i].split('+').map(Number).concat(0).slice(0,2);
    if(this.cuti(nama)[t]) return [0,0];
    const rajin=acak(nama), suka=acak(nama+'l'), r=acak(nama+t), q=acak(t+nama);
    if(!this.kerja(t)) return [0,suka>.75&&r>.8?4:0];
    return [r<rajin*.8+.15?7.5:[4,5,6,7][Math.floor(q*4)], q<suka*.45?1+Math.floor(r*3):0];
  },
  /* pilihan bulan dan rentang tanggal */
  rentang(el,ubah){
    const R={a:'2026-12-01',b:this.hariIni}, self=this, BLN=[['2026-10','Oktober 2026'],['2026-11','November 2026'],['2026-12','Desember 2026']];
    el.innerHTML=`<label>Bulan<select data-r="bln"><option value="">Rentang sendiri</option>${BLN.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label>
      <label>Dari<input type="date" data-r="a" min="${this.awalData}" max="${this.hariIni}"></label><label>Sampai<input type="date" data-r="b" min="${this.awalData}" max="${this.hariIni}"></label>
      <button type="button" class="btn-ghost" data-r="hari">Hari ini</button><button type="button" class="btn-ghost" data-r="minggu">Minggu ini</button>`;
    const q=k=>el.querySelector(`[data-r="${k}"]`);
    const set=(a,b)=>{ if(a<self.awalData)a=self.awalData; if(b>self.hariIni)b=self.hariIni; if(a>b)[a,b]=[b,a]; R.a=a;R.b=b; q('a').value=a;q('b').value=b;
      const m=a.slice(0,7), akhir=m===self.hariIni.slice(0,7)?self.hariIni:self.hari(m+'-01',m+'-31').filter(t=>t.startsWith(m)).pop();
      q('bln').value=a===m+'-01'&&b===akhir?m:''; ubah(R) };
    q('bln').onchange=e=>{const m=e.target.value; if(m) set(m+'-01',self.hari(m+'-01',m+'-31').filter(t=>t.startsWith(m)).pop())};
    q('a').onchange=q('b').onchange=()=>{ if(q('a').value&&q('b').value) set(q('a').value,q('b').value) };
    q('hari').onclick=()=>set(self.hariIni,self.hariIni);
    q('minggu').onclick=()=>set('2026-12-07',self.hariIni);
    set(R.a,R.b); return R;
  },
  kantor(){ try{const s=JSON.parse(localStorage.getItem(KK)); if(s&&s.libur) return s}catch(e){} return kantorAwal() },
  simpanKantor(s){ try{localStorage.setItem(KK,JSON.stringify(s)); return true}catch(e){return false} },
  load(){ try{const s=JSON.parse(localStorage.getItem(KEY)); if(s&&s.events&&s.others) return s}catch(e){} return seed() },
  save(s){ try{localStorage.setItem(KEY,JSON.stringify(s)); return true}catch(e){return false} },
  reset(){ localStorage.removeItem(KEY); localStorage.removeItem(KK); localStorage.removeItem(KL) },
  onChange(f){ addEventListener('storage',e=>{if(e.key===KEY||e.key===KK||e.key===KL||e.key===null)f()}); addEventListener('pageshow',e=>{if(e.persisted)f()}) }
};
})();
