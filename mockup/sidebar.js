/* Satu sidebar untuk semua halaman mockup. Atasan = menu pegawai ditambah kelompok "Tim saya".
   Peran hanya untuk demo, disimpan di browser ini. */
const PERAN=(()=>{
  const aside=document.querySelector('aside[data-on]');
  let p='pegawai';
  try{
    if(aside.dataset.need) localStorage.setItem('lk_peran',aside.dataset.need);
    p=localStorage.getItem('lk_peran')||p;
  }catch(e){ p=aside.dataset.need||p }
  const ico=d=>`<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const item=(k,label,d,extra='',attr='')=>`<button data-k="${k}" ${attr} class="${aside.dataset.on===k?'on':''}">${ico(d)} ${label}${extra}</button>`;
  const menunggu=()=>{const s=demo.load(), l=demo.lingkup(p); return s.events.map(x=>({...x,who:'Pegawai Contoh'})).concat(s.others).filter(x=>x.st==='diajukan'&&l.semua.includes(x.who)).length};
  const setuju=()=>item('persetujuan','Persetujuan','M3 8.5 6.5 12 13 4.5',`<span class="n" id="badge">${menunggu()}</span>`);
  const SIAPA={pegawai:'<b>Pegawai Contoh</b>Staf, Tim Media Sosial<br>Atasan langsung: Ketua Tim Contoh',
    atasan:'<b>Ketua Tim Contoh</b>Atasan langsung, Tim Media Sosial',
    pimpinan:'<b>Kepala Biro Contoh</b>Pimpinan, Biro Komunikasi Publik',
    admin:'<b>Admin TU Contoh</b>Admin Tata Usaha',
    kasubbag:'<b>Kasubbag TU Contoh</b>Subbag Tata Usaha',
    kabag:'<b>Kabag PPP Contoh</b>Pelayanan Publik dan Publikasi'};
  const LABEL={pegawai:'pegawai',atasan:'ketua tim',kasubbag:'kasubbag',kabag:'kabag',pimpinan:'pimpinan',admin:'admin'};
  const laporan=item('laporan','Laporan','M4 1.5h6l3 3v10H4zM10 1.5v3h3M6 8h5M6 11h5');
  if(!SIAPA[p]) p='pegawai';
  aside.innerHTML=`<div class="logo"><i></i> LogKerja PKP</div>
    <button class="btn-primary" data-k="catat">+ Catat kegiatan</button>
    <nav>
      ${item('beranda','Beranda','M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4z','','data-v="beranda"')}
      ${item('kalender','Kalender','M2 4h12v10H2zM2 7h12M5.5 2v3M10.5 2v3','','data-v="kalender"')}
      ${item('log','Log &amp; Output','M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01')}
      ${item('riwayat','Riwayat','M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12M8 4.5V8l2.5 1.5')}
      ${item('rekap','Rekap','M8 2v8M4.8 7 8 10.2 11.2 7M2.5 13.5h11')}
      ${p==='atasan'?`<span class="grp">Tim saya</span>
      ${setuju()}
      ${item('rekaptim','Rekap tim','M2.5 13.5h11M4 11V7M8 11V3M12 11V9')}
      ${laporan}`:''}
      ${p==='kasubbag'||p==='kabag'?`<span class="grp">${p==='kabag'?'Bagian':'Subbagian'}</span>
      ${setuju()}
      ${laporan}`:''}
      ${p==='pimpinan'?`<span class="grp">Biro</span>
      ${setuju()}
      ${item('biro','Ringkasan biro','M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z')}
      ${laporan}`:''}
      ${p==='admin'?`<span class="grp">Tata Usaha</span>
      ${item('admin','Kelola pegawai','M6 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M1.5 13.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 5h3.5M11 8h3.5')}`:''}
    </nav>
    <div class="me">${SIAPA[p]}<span class="peran">Demo: lihat sebagai ${Object.keys(SIAPA).map(k=>`<button class="link" data-k="peran" data-p="${k}" aria-pressed="${k===p}">${LABEL[k]}</button>`).join('')}</span></div>`;
  const css=document.createElement('style');
  css.textContent=`.peran{display:block;margin-top:6px}.peran .link{display:inline-block;margin:2px 8px 0 0;text-transform:capitalize}.peran .link[aria-pressed=true]{color:var(--n900);text-decoration:none}
    nav .n{margin-left:auto;background:var(--brand-600);color:var(--surface);border-radius:99px;padding:0 7px;font-size:11px}
    nav .grp{margin:10px 10px 2px;font-size:12px;color:var(--n500);white-space:nowrap;align-self:flex-start}
    @media (max-width:800px){nav .grp{margin:0 4px;align-self:center}}`;
  document.head.appendChild(css);
  const HAL={log:'log-output.html',persetujuan:'persetujuan-atasan.html',rekaptim:'rekap-atasan.html',biro:'pimpinan-biro.html',admin:'admin-tu.html',laporan:'laporan.html'};
  aside.addEventListener('click',e=>{
    const k=e.target.closest('button[data-k]')?.dataset.k; if(!k) return;
    const diDashboard=typeof go==='function';
    if(k==='peran'){
      const baru=e.target.closest('button').dataset.p; if(baru===p) return;
      try{localStorage.setItem('lk_peran',baru)}catch(err){}
      location.href={atasan:HAL.persetujuan,pimpinan:HAL.biro,admin:HAL.admin,kasubbag:HAL.laporan,kabag:HAL.laporan}[baru]||'dashboard-pegawai.html';
    }
    else if(k==='beranda'||k==='kalender') diDashboard?go(k):location.href='dashboard-pegawai.html'+(k==='kalender'?'#kalender':'');
    else if(k==='catat') diDashboard?quickAdd():location.href='dashboard-pegawai.html#catat';
    else if(HAL[k]) { if(aside.dataset.on!==k) location.href=HAL[k] }
    else if(typeof toast==='function') toast('Layar ini belum dimockup');
  });
  return p;
})();
