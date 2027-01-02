/* Parser fail jadual sekolah untuk Sistem Relief Guru.
   Membaca terus dari fail jadual: nama sekolah, tahun, hari, guru, subjek,
   kelas, kumpulan, bilik, pelajaran, kad jadual (hari + waktu) dan
   masa mula/tamat setiap waktu.
   Hasilnya model DATA untuk sistem relief:
   {guru:[{nama,singkat}], hari:[], waktu:{}, free:{}, kelas:[], masa:{}}
   Diuji pada fail SK Tandop Besar 2027, SK Selama 2026, SK Seri Utama 2027
   dan SMK Jitra 2026/2027. */
(function(root){
'use strict';

const HARI_LALAI=['ISNIN','SELASA','RABU','KHAMIS','JUMAAT','SABTU','AHAD'];

function huraiFailJadual(input){
 const b=input instanceof Uint8Array?input:new Uint8Array(input);
 if(b.length<1000) throw 'Fail terlalu kecil, bukan fail jadual yang sah.';
 const dv=new DataView(b.buffer,b.byteOffset,b.byteLength);
 const i16=o=>dv.getInt16(o,true), i32=o=>dv.getInt32(o,true);
 const teks=(o,n)=>{let s='';for(let i=0;i<n;i++)s+=String.fromCharCode(b[o+i]);return s;};
 const bolehCetak=(o,n)=>{for(let i=0;i<n;i++){const c=b[o+i];if(c<32||c>126)return false;}return true;};

 /* ---- rantaian rekod berindeks (kumpulan=6, pelajaran=7, hari=8) ---- */
 function rantaian(jenis){
  const peta=new Map();
  for(let i=4;i+8<=b.length;i++){
   if(b[i]!==0||b[i+1]!==1||b[i+2]!==0||b[i+3]!==0||b[i+4]!==0||b[i+5]!==jenis||b[i+6]!==0||b[i+7]!==0)continue;
   const r=i-4, idx=i16(r);
   if(i16(r+2)!==0||idx<0||idx>20000)continue;
   if(!peta.has(idx))peta.set(idx,[]);
   peta.get(idx).push(r);
  }
  let terbaik=[];
  for(const mula of peta.get(0)||[]){
   const seq=[mula];let pos=mula;
   for(let idx=1;idx<20000;idx++){
    const calon=(peta.get(idx)||[]).filter(r=>r-pos>=40&&r-pos<=500);
    if(!calon.length)break;
    pos=Math.min(...calon);seq.push(pos);
   }
   if(seq.length>terbaik.length)terbaik=seq;
  }
  return terbaik;
 }

 /* ---- pasangan nama + singkatan dalam rekod ---- */
 function pasanganDi(j){
  const ln=b[j];
  if(!ln||ln>80||j+1+ln>=b.length||!bolehCetak(j+1,ln))return null;
  const nama=teks(j+1,ln);
  if(!/[A-Za-z]/.test(nama))return null;
  const ls=b[j+1+ln];
  if(ls>80||j+2+ln+ls>b.length)return null;
  let singkat='';
  if(ls===1&&b[j+2+ln]===0)singkat='';
  else if(ls){if(!bolehCetak(j+2+ln,ls))return null;singkat=teks(j+2+ln,ls);}
  return {nama:nama.trim(),singkat:singkat.trim(),akhir:j+2+ln+ls};
 }
 function pasanganRekod(r){
  for(const off of [48,56,40]){const p=pasanganDi(r+off);if(p)return p;}
  for(let j=r+40;j<r+72;j++){const p=pasanganDi(j);if(p)return p;}
  return null;
 }

 /* ---- entiti berpenanda: subjek #3375, guru 1|...;, kelas 0|...;, bilik 3|...; ---- */
 function entitiPenanda(regex,tapis){
  const hasil=[];
  const s=teks(0,b.length);
  let m;
  while((m=regex.exec(s))!==null){
   if(tapis&&!tapis(m[1]))continue;
   // Nama berada selepas penanda; sesetengah rekod ada nama ikon (cth.
   // alarm.png) atau penanda tambahan (#3487 / CIKGU) sebelum nama sebenar.
   let p=null;
   for(let j=m.index+m[0].length;j<m.index+m[0].length+110&&!p;j++){
    if(b[j-1]!==0&&b[j-1]!==2)continue;
    const calon=pasanganDi(j);
    if(calon&&!/^#/.test(calon.nama)&&!/\.(png|jpe?g|gif|bmp)$/i.test(calon.nama)&&calon.nama!=='EduPage ID')p=calon;
   }
   if(p)hasil.push(p);
  }
  return hasil;
 }

 const subjekMentah=entitiPenanda(/#3375/g);
 let guruMentah=entitiPenanda(/1\|([^;]{0,60});/g,n=>n&&!/internal/i.test(n));
 if(!guruMentah.length)guruMentah=entitiPenanda(/#3487/g);
 if(!guruMentah.length){for(let j=1;j<b.length;j++){const p=pasanganDi(j);if(!p)continue;let z=0;while(b[p.akhir+z]===0)z++;if(z===17&&b[p.akhir+z]===10&&b[p.akhir+z+4]===10)guruMentah.push(p);}}
 let kelasMentah=entitiPenanda(/0\|([^;]{0,60});/g,n=>n&&!/internal/i.test(n));
 if(!kelasMentah.length)kelasMentah=entitiPenanda(/#3956/g);
 // Rekod kelas menyenaraikan indeks kumpulan kelas itu sendiri selepas
 // nama kelas. Ini sumber pemetaan kumpulan->kelas yang tepat; turutan
 // blok kumpulan tidak semestinya ikut turutan kelas (cth. kumpulan
 // Muslim/JAWI/BA/BT disisip antara blok kelas lain).
 kelasMentah.forEach(k=>{
  let o=k.akhir;
  if(o<b.length&&b[o]>0&&b[o]<=30&&bolehCetak(o+1,b[o]))o+=1+b[o];
  if(o<b.length&&b[o]===0)o++;
  if(o+8>b.length)return;
  const bil=i32(o+4);
  if(bil<1||bil>40)return;
  const senarai=[];
  for(let i=0;i<bil;i++){
   const gi=i32(o+8+4*i);
   if(gi<0||gi>20000)return;
   senarai.push(gi);
  }
  k.kumpulanIdx=senarai;
  // Matriks masa kelas selepas senarai kumpulan: 7 hari x 32 waktu.
  // Kod 0 = slot dikunci/tidak tersedia, 4 = slot tersedia, 6 = luar
  // julat waktu sekolah. Ini membezakan ruang kosong yang dikunci
  // daripada ruang kosong biasa yang belum diisi kad.
  // Penanda sebelum matriks ialah 01 06 00 00 00; kelas khas/PRA ada
  // medan tambahan sebelum penanda itu, jadi cari penanda terdekat yang
  // diikuti matriks kod sah, bukan andaikan jarak tetap.
  for(let m=o+8+4*bil;m<o+8+4*bil+400&&m+5+7*32*4<=b.length;m++){
   if(!(b[m]===1&&b[m+1]===6&&b[m+2]===0&&b[m+3]===0&&b[m+4]===0))continue;
   const mula=m+5,matriks=[];
   for(let d=0;d<7;d++){const baris=[];for(let w=0;w<32;w++)baris.push(i32(mula+(d*32+w)*4));matriks.push(baris);}
   const kod=[...new Set(matriks.flat())];
   if(kod.every(x=>[0,4,6].includes(x))&&matriks.some(r=>r.includes(6))){k.matriksMasa=matriks;break;}
  }
 });
 const bilikMentah=entitiPenanda(/3\|([^;]{0,60});/g,n=>n&&!/internal/i.test(n));

 if(!guruMentah.length)throw 'Senarai guru tidak dijumpai dalam fail jadual ini. Fail mungkin kosong atau belum ada guru didaftarkan.';
 if(!subjekMentah.length)throw 'Senarai subjek tidak dijumpai dalam fail jadual ini.';
 if(!kelasMentah.length)throw 'Senarai kelas tidak dijumpai dalam fail jadual ini.';

 // Nama pendek guru mesti unik (ia kunci dalam sistem relief).
 const gunaSingkat=new Set(), guru=guruMentah.map(g=>{
  let singkat=(g.singkat||g.nama).trim()||g.nama;
  if(gunaSingkat.has(singkat.toUpperCase())){
   let n=2;while(gunaSingkat.has((singkat+' '+n).toUpperCase()))n++;
   singkat=singkat+' '+n;
  }
  gunaSingkat.add(singkat.toUpperCase());
  return {nama:g.nama,singkat};
 });
 const subjek=subjekMentah.map(s=>(s.singkat||s.nama).trim());
 const kelasNama=kelasMentah.map(k=>(k.nama==='CLASSTT'?(k.singkat||k.nama):k.nama).trim());
 const bilikNama=bilikMentah.map(x=>(x.singkat||x.nama).trim());
 // Tagging guru kelas disimpan dalam rekod guru: penanda 65536 pada
 // akhir+60 dan indeks kelas pada akhir+64 (nilai indeks x 65536).
 const guruKelas={};
 guruMentah.forEach((g,gi)=>{
  if(g.akhir+68>b.length)return;
  if(i32(g.akhir+60)!==65536)return;
  const ci=i32(g.akhir+64)/65536;
  if(Number.isInteger(ci)&&ci>=0&&ci<kelasNama.length)guruKelas[kelasNama[ci]]=guru[gi].nama;
 });

 /* ---- kumpulan kelas ---- */
 const rekodKumpulan=rantaian(6);
 if(!rekodKumpulan.length)throw 'Kumpulan kelas tidak dijumpai dalam fail jadual ini.';
 const kumpulan=[];let kelasSemasa=-1;
 rekodKumpulan.forEach(r=>{
  const p=pasanganRekod(r);
  const nama=p?p.nama:'';
  if(/entire|keseluruhan|seluruh/i.test(nama)||kelasSemasa<0)kelasSemasa++;
  kumpulan.push({nama,kelas:kelasSemasa,seluruh:/entire|keseluruhan|seluruh/i.test(nama)});
 });
 if(kelasSemasa+1!==kelasNama.length){
  // Bilangan kumpulan "seluruh kelas" tidak sepadan dengan senarai kelas:
  // agihkan kumpulan mengikut turutan kelas yang ada sebaik mungkin.
  kumpulan.forEach((k,i)=>{k.kelas=Math.min(kelasNama.length-1,Math.floor(i*kelasNama.length/kumpulan.length));});
 }
 // Pemetaan tepat dari senarai kumpulan dalam rekod kelas mengatasi
 // andaian turutan blok di atas.
 const petaKumpulanKelas=new Map();let kumpulanBerulang=0;
 kelasMentah.forEach((k,ki)=>{(k.kumpulanIdx||[]).forEach(gi=>{
  if(petaKumpulanKelas.has(gi))kumpulanBerulang++;
  petaKumpulanKelas.set(gi,ki);
 });});
 // Keselamatan: jangan sesekali hasilkan relief dengan pemetaan kelas
 // yang diandaikan. Jika senarai kumpulan rekod kelas tidak meliputi
 // semua kumpulan tepat sekali, tolak fail dengan mesej jelas.
 if(petaKumpulanKelas.size!==kumpulan.length||kumpulanBerulang||
    [...petaKumpulanKelas.keys()].some(gi=>gi<0||gi>=kumpulan.length))
  throw 'Pemetaan kumpulan ke kelas dalam fail jadual ini tidak dapat disahkan dengan tepat ('+petaKumpulanKelas.size+' daripada '+kumpulan.length+' kumpulan). App tidak akan meneka kelas kerana relief boleh salah. Sila semak fail itu dalam perisian jadual anda dan eksport semula.';
 kumpulan.forEach((k,i)=>{k.kelas=petaKumpulanKelas.get(i);});

 /* ---- hari persekolahan ---- */
 const rekodHari=rantaian(8);
 const amaran=[];
 let hari=[];
 if(rekodHari.length>2){
  hari=rekodHari.slice(2).map(r=>{const p=pasanganRekod(r);return p?p.nama.toUpperCase():'';});
 }
 let hariAndaian=false;
 if(!hari.length||hari.some(h=>!h)){
  hari=HARI_LALAI.slice(0,Math.max(5,hari.length||5));
  hariAndaian=true;
  amaran.push('Nama hari tiada dalam fail, jadi hari diandaikan '+hari[0]+' hingga '+hari[hari.length-1]+'. Jika sekolah anda bermula Ahad, pilih Minggu sekolah Ahad–Khamis dan label hari akan ditukar automatik.');
 }

 /* ---- pelajaran ---- */
 const rekodPelajaran=rantaian(7);
 if(!rekodPelajaran.length)throw 'Pelajaran tidak dijumpai dalam fail jadual ini. Jadual mungkin belum dibina.';
 const pelajaran=rekodPelajaran.map(r=>{
  const bilKumpulan=i16(r+86);
  if(bilKumpulan<0||bilKumpulan>400)throw 'Struktur pelajaran dalam fail jadual ini tidak dikenali.';
  const kumpulanIdx=[];
  for(let i=0;i<bilKumpulan;i++)kumpulanIdx.push(i32(r+90+4*i));
  const tp=90+4*bilKumpulan, bilGuru=i16(r+tp);
  if(bilGuru<0||bilGuru>400)throw 'Struktur pelajaran dalam fail jadual ini tidak dikenali.';
  const guruIdx=[];
  for(let i=0;i<bilGuru;i++)guruIdx.push(i32(r+tp+4+4*i));
  // Senarai bilik selepas senarai guru (10001 = bilik kelas sendiri).
  let bilikIdx=[];
  const bp=r+tp+4+4*bilGuru;
  if(bp+4<=b.length){
   const bilBilik=i32(bp);
   if(bilBilik>=0&&bilBilik<=400)for(let i=0;i<bilBilik;i++)bilikIdx.push(i32(bp+4+4*i));
  }
  return {tempohKad:b[r+61]+1,subjek:i16(r+82),kumpulan:kumpulanIdx,guru:guruIdx,bilik:bilikIdx};
 });
 // Sahkan semua rujukan pelajaran dalam julat senarai masing-masing;
 // rujukan luar julat bermakna struktur fail tidak difahami dengan tepat.
 pelajaran.forEach(p=>{
  if(p.subjek<0||p.subjek>=subjek.length||
     p.kumpulan.some(gi=>gi<0||gi>=kumpulan.length)||
     p.guru.some(gi=>gi<0||gi>20000))
   throw 'Rujukan subjek, kumpulan atau guru dalam fail jadual ini tidak sepadan dengan senarai dalam fail. App tidak akan meneka kerana relief boleh salah.';
 });
 // Sesetengah fail ada guru tambahan di hujung senarai tanpa penanda biasa.
 const guruMaks=Math.max(-1,...pelajaran.flatMap(p=>p.guru));
 if(guruMaks>=guru.length){
  const s=teks(0,b.length);
  const penanda=[...s.matchAll(/1\|[^;]{0,60};/g)];
  const dari=penanda.length?penanda[penanda.length-1].index:0;
  const hingga=rekodKumpulan[0]||b.length;
  const namaSedia=new Set(guru.map(g=>g.nama.toUpperCase()));
  for(let j=dari;j<hingga&&guru.length<=guruMaks;j++){
   if(b[j-1]!==0&&b[j-1]!==2)continue;
   const calon=pasanganDi(j);
   if(!calon||calon.nama.length<8||!/^[A-Z][A-Z .'@()/-]+$/.test(calon.nama))continue;
   if(!calon.singkat||calon.singkat.length>15||namaSedia.has(calon.nama.toUpperCase()))continue;
   if(calon.nama==='EduPage ID')continue;
   namaSedia.add(calon.nama.toUpperCase());
   let singkat=calon.singkat;
   if(gunaSingkat.has(singkat.toUpperCase())){let n=2;while(gunaSingkat.has((singkat+' '+n).toUpperCase()))n++;singkat=singkat+' '+n;}
   gunaSingkat.add(singkat.toUpperCase());
   guru.push({nama:calon.nama,singkat});
  }
 }
 pelajaran.forEach(p=>{
  if(p.subjek<0||p.subjek>=subjek.length)throw 'Rujukan subjek dalam fail jadual ini tidak sepadan dengan senarai subjek.';
  p.guru.forEach(g=>{if(g<0||g>=guru.length)throw 'Rujukan guru dalam fail jadual ini tidak sepadan dengan senarai guru.';});
  p.kumpulan.forEach(k=>{if(k<0||k>=kumpulan.length)throw 'Rujukan kelas dalam fail jadual ini tidak sepadan dengan senarai kelas.';});
 });

 /* ---- kad jadual (hari + waktu setiap pelajaran) ---- */
 const pelajaranTerakhir=rekodPelajaran[rekodPelajaran.length-1];
 function cubaKad(kepala,bilKad){
  let pos=kepala+8;const kad=[];const belumLetak=[];
  for(let c=0;c<bilKad;c++){
   if(pos+47>b.length)return null;
   if(b[pos+28]===0){belumLetak.push({pelajaran:i16(pos+38)});pos+=47;continue;} // kad belum masuk jadual; indeks pelajaran pada +38 sama seperti kad tersusun
   const extra=b[pos]?4:0;
   if(pos+75+extra>b.length)return null;
   const seg=pos;
   kad.push({
    pelajaran:i16(seg+38),
    // Bendera byte pertama = kad ada bilik khas; tanpa bendera nilai ini
    // hanya penanda bilik kelas sendiri.
    bilik:b[pos]?i16(seg+42):-1,
    waktu:i16(seg+50+extra),
    hariBit:i16(seg+62+extra)
   });
   pos+=75+extra;
  }
  const sahBelum=belumLetak.filter(k=>k.pelajaran>=0&&k.pelajaran<pelajaran.length).length;
  const sah=kad.filter(k=>k.pelajaran>=0&&k.pelajaran<pelajaran.length&&k.waktu>=1&&k.waktu<=20&&
   k.hariBit>0&&(k.hariBit&(k.hariBit-1))===0&&Math.log2(k.hariBit)<hari.length).length;
  return {kad,belumLetak,sah:sah+sahBelum,sahTersusun:sah,akhir:pos};
 }
 let kadTerbaik=null;
 for(let off=pelajaranTerakhir+100;off<pelajaranTerakhir+20000&&off+8<=b.length;off++){
  const bilKad=i32(off);
  if(bilKad<10||bilKad>200000||i32(off+4)!==-1)continue;
  const hasil=cubaKad(off,bilKad);
  if(hasil&&(hasil.kad.length||hasil.belumLetak.length)&&(!kadTerbaik||hasil.sah>kadTerbaik.sah))kadTerbaik=hasil;
 }
 if(!kadTerbaik||kadTerbaik.sah<(kadTerbaik.kad.length+kadTerbaik.belumLetak.length)*0.95)
  throw 'Kad jadual (hari dan waktu) tidak dapat dibaca dengan pasti dari fail jadual ini. Sila semak fail jadual itu dalam perisian jadual anda dan eksport semula.';
 const kad=kadTerbaik.kad.filter(k=>k.pelajaran>=0&&k.pelajaran<pelajaran.length&&k.waktu>=1&&k.waktu<=20&&
  k.hariBit>0&&(k.hariBit&(k.hariBit-1))===0&&Math.log2(k.hariBit)<hari.length);
 const kadBelumLetak=kadTerbaik.belumLetak.filter(k=>k.pelajaran>=0&&k.pelajaran<pelajaran.length);

 /* ---- bina model DATA ---- */
 const waktu={}, kelasSlot=[], aktivitiSlot=[], mengajar=new Set(), guruAdaKelas=new Set();
 hari.forEach(h=>{waktu[h]=[];});
 const labelKelas=p=>{
  const label=[...new Set(p.kumpulan.map(ki=>{
   const k=kumpulan[ki];
   const nama=kelasNama[k.kelas]||('Kelas '+(k.kelas+1));
   return k.seluruh||!k.nama?nama:nama+' ('+k.nama+')';
  }))];
  return label.join(', ');
 };
 kad.forEach(k=>{
  const p=pelajaran[k.pelajaran];
  const namaHari=hari[Math.log2(k.hariBit)];
  const tempoh=Math.min(5,Math.max(1,p.tempohKad||1));
  for(let w=k.waktu;w<k.waktu+tempoh;w++){
   if(!waktu[namaHari].includes(w))waktu[namaHari].push(w);
   if(!p.guru.length)aktivitiSlot.push({hari:namaHari,waktu:w,kelas:labelKelas(p),subjek:subjek[p.subjek],guru:''});
   p.guru.forEach(gi=>{
    guruAdaKelas.add(gi);
    mengajar.add(gi+'|'+namaHari+'|'+w);
    const bilik=(k.bilik>=0&&k.bilik<bilikNama.length)?bilikNama[k.bilik]:'';
    kelasSlot.push({hari:namaHari,waktu:w,kelas:labelKelas(p),subjek:subjek[p.subjek],guru:guru[gi].singkat,...(bilik?{bilik}:{})});
   });
  }
 });
 Object.values(waktu).forEach(a=>a.sort((x,y)=>x-y));
 // Buang pendua slot (cth. kelas bergabung direkod dua kali).
 const unik=new Set();
 const kelasTunggal=kelasSlot.filter(k=>{
  const kunci=[k.hari,k.waktu,k.kelas,k.subjek,k.guru].join('|');
  if(unik.has(kunci))return false;unik.add(kunci);return true;
 });
 // Kelas bergabung: guru yang sama, waktu yang sama, subjek dan bilik yang
 // sama untuk beberapa kelas/kumpulan menjadi satu slot relief sahaja.
 const gabung=new Map();
 kelasTunggal.forEach(k=>{
  const kunci=[k.hari,k.waktu,k.subjek,k.guru,k.bilik||''].join('|');
  if(gabung.has(kunci)){
   const sedia=gabung.get(kunci);
   if(!sedia.kelas.split(', ').includes(k.kelas))sedia.kelas+=', '+k.kelas;
  }else gabung.set(kunci,{...k});
 });
 const kelas=[...gabung.values()];
 const unikJ=new Set();
 const slotJadual=[...kelasTunggal,...aktivitiSlot].filter(k=>{
  const kunci=[k.hari,k.waktu,k.kelas,k.subjek,k.guru].join('|');
  if(unikJ.has(kunci))return false;unikJ.add(kunci);return true;
 });
 if(!kelas.length)throw 'Tiada slot mengajar berguru dijumpai dalam fail jadual ini. Jadual mungkin belum siap diletakkan.';

 // Guru free: tidak mengajar waktu itu. Guru yang langsung tiada kelas
 // sepanjang minggu (cth. pentadbir) tidak dimasukkan supaya tidak
 // dipilih automatik; mereka masih boleh dipilih secara manual.
 const free={};
 hari.forEach(h=>{
  waktu[h].forEach(w=>{
   free[h+'|'+w]=guru.filter((g,gi)=>guruAdaKelas.has(gi)&&!mengajar.has(gi+'|'+h+'|'+w)).map(g=>g.singkat);
  });
 });
 // Audit ketepatan: clash guru dan tempoh kad luar julat mesti
 // dilaporkan, bukan senyap menghasilkan relief yang salah.
 const kiraMengajar=new Map();
 kelasSlot.forEach(k=>{
  const kunci=k.guru+'|'+k.hari+'|'+k.waktu+'|'+k.subjek;
  kiraMengajar.set(kunci,(kiraMengajar.get(kunci)||0)+1);
 });
 const clashGuru=[...new Set(kelasSlot.filter(k=>{
  const sama=kelasSlot.filter(x=>x.guru===k.guru&&x.hari===k.hari&&x.waktu===k.waktu);
  return new Set(sama.map(x=>x.subjek+'|'+x.kelas.split(' (')[0])).size>1 &&
   new Set(sama.map(x=>x.subjek)).size>1;
 }).map(k=>k.guru+' '+k.hari+' Waktu '+k.waktu))];
 if(clashGuru.length)amaran.push('Audit jumpa '+clashGuru.length+' clash guru (guru sama, masa sama, subjek berbeza): '+clashGuru.slice(0,5).join('; ')+'. Semak jadual asal sebelum guna relief.');
 pelajaran.forEach(p=>{
  if(p.tempohKad<1||p.tempohKad>5)amaran.push('Ada kad pelajaran dengan tempoh luar julat dalam fail; semak jadual asal.');
 });
 const guruTanpaKelas=guru.filter((g,gi)=>!guruAdaKelas.has(gi)).map(g=>g.singkat);
 if(guruTanpaKelas.length)amaran.push(guruTanpaKelas.length+' guru tiada kelas dalam jadual ('+guruTanpaKelas.join(', ')+') tidak akan dipilih automatik.');

 /* ---- masa mula/tamat setiap waktu ----
    Masa disimpan sebagai empat int32 (jam mula, minit mula, jam tamat,
    minit tamat) dalam blok waktu yang berulang kira-kira setiap 16,860
    bait di awal fail. Set masa utama ialah rantaian pertama yang
    bersambung (mula waktu seterusnya = tamat waktu sebelumnya); set
    masa lain dalam fail (cth. sesi kedua) tidak digunakan. Waktu yang
    masa tidak dinyatakan berasingan disambung ikut tempoh waktu
    sebelumnya, sama seperti paparan jadual asal. */
 function masaDi(o){
  if(o<0||o+16>b.length)return null;
  const jm=i32(o),mm=i32(o+4),jt=i32(o+8),mt=i32(o+12);
  if(jm<4||jm>16||jt<jm||jt>20||mm<0||mm>59||mt<0||mt>59)return null;
  const mula=jm*60+mm,tamat=jt*60+mt;
  if(tamat-mula<5||tamat-mula>120)return null;
  return {offset:o,mula,tamat};
 }
 const fmtMasa=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 /* ---- label jadual bermasa (cth. KARAKTER 9:45-10:00) ----
    Label bukan kad pelajaran: ia tidak masuk relief. Ia diimbas untuk
    paparan print jadual sahaja. Coraknya: nama label berawalan panjang
    sejurus sebelum empat int32 masa mula/tamat. Label penuh (jika ada)
    ialah rentetan berawalan panjang sebelum nama pendek label. */
 const labelJadual=[];
 for(let o=16;o+16<=b.length;o++){
  const m=masaDi(o);
  if(!m||m.tamat-m.mula>90)continue;
  const jm=i32(o),mm=i32(o+4),jt=i32(o+8),mt=i32(o+12);
  if(mm%5||mt%5)continue;
  let nama='';
  for(let ln=3;ln<=60&&!nama;ln++){
   const mulaNama=o-ln;
   if(mulaNama>0&&b[mulaNama-1]===ln&&bolehCetak(mulaNama,ln)&&/[A-Za-z]/.test(teks(mulaNama,ln)))
    nama=teks(mulaNama,ln).trim();
  }
  if(!nama)continue;
  // Label penuh: rentetan berawalan panjang sebelum nama pendek.
  let penuh=nama, hujung=o-nama.length-1;
  for(let k=0;k<3;k++){
   let jumpa='';
   for(let ln=3;ln<=80&&!jumpa;ln++){
    const mulaTeks=hujung-ln;
    if(mulaTeks>0&&b[mulaTeks-1]===ln&&bolehCetak(mulaTeks,ln)&&/[A-Za-z]/.test(teks(mulaTeks,ln))){
     jumpa=teks(mulaTeks,ln).trim();hujung=mulaTeks-1;
    }
   }
   if(!jumpa)break;
   if(jumpa.length>penuh.length)penuh=jumpa;
  }
  labelJadual.push({nama,penuh,mula:fmtMasa(m.mula),tamat:fmtMasa(m.tamat),offset:o});
 }
 const offsetLabel=new Set(labelJadual.map(x=>x.offset));
 const rantaianMasa=[];
 for(let o=400;o<4000&&!rantaianMasa.length;o+=2){
  const m=masaDi(o);
  if(m&&m.tamat-m.mula>=10)rantaianMasa.push(m);
 }
 while(rantaianMasa.length&&rantaianMasa.length<20){
  const sebelum=rantaianMasa[rantaianMasa.length-1];
  let jumpa=null;
  for(let o=sebelum.offset+15000;o<sebelum.offset+19000&&o+16<=b.length;o+=2){
   const m=masaDi(o);
   if(m&&m.mula===sebelum.tamat){jumpa=m;break;}
  }
  if(!jumpa)break;
  // Blok masa label (cth. KARAKTER) bukan waktu pelajaran: rantaian
  // diteruskan dari tamat label, tetapi label tidak dikira waktu.
  if(offsetLabel.has(jumpa.offset)){
   let seterusnya=null;
   for(let o=jumpa.offset+15000;o<jumpa.offset+19000&&o+16<=b.length;o+=2){
    const m=masaDi(o);
    if(m&&m.mula===jumpa.tamat){seterusnya=m;break;}
   }
   if(!seterusnya)break;
   jumpa=seterusnya;
  }
  rantaianMasa.push(jumpa);
 }
 const masa={};
 rantaianMasa.forEach((m,i)=>{masa[i+1]={mula:fmtMasa(m.mula),tamat:fmtMasa(m.tamat)};});
 const waktuMaks=Math.max(0,...Object.values(waktu).flat());
 if(rantaianMasa.length&&rantaianMasa.length<waktuMaks){
  const akhir=rantaianMasa[rantaianMasa.length-1];
  const tempoh=akhir.tamat-akhir.mula;
  let mula=akhir.tamat;
  for(let w=rantaianMasa.length+1;w<=waktuMaks;w++){
   masa[w]={mula:fmtMasa(mula),tamat:fmtMasa(mula+tempoh)};
   mula+=tempoh;
  }
  amaran.push('Masa waktu '+(rantaianMasa.length+1)+' hingga '+waktuMaks+' tidak dinyatakan berasingan dalam fail, jadi disambung ikut tempoh waktu sebelumnya.');
 }
 if(!rantaianMasa.length)amaran.push('Masa setiap waktu tidak dijumpai dalam fail ini, jadi masa tidak dipaparkan.');

 /* ---- set masa loceng ikut kumpulan kelas ----
    Blok waktu di awal fail menyimpan beberapa set masa loceng
    (set utama, set Tahun 1, set PRA dan lain-lain). Setiap set ialah
    rantaian masa bersambung merentas blok waktu berturutan. Kelas PRA
    guna rantaian yang bermula paling lewat pada waktu pertama; kelas
    Tahun 1 guna rantaian yang melalui masa label REHAT TAHUN 1
    varian (rehat yang bermula sebelum masa label utama). Kelas lain
    guna set utama. */
 const semuaMasaBlok=[];
 for(let o=400;o<260000&&o+16<=b.length;o++){
  const m=masaDi(o);
  if(m&&m.tamat-m.mula>=10&&(i32(o+4)%5===0)&&(i32(o+12)%5===0))semuaMasaBlok.push(m);
 }
 function rantaianDari(mulaMasa){
  const rantai=[mulaMasa];
  while(rantai.length<24){
   const sebelum=rantai[rantai.length-1];
   const calon=semuaMasaBlok.filter(m=>m.offset>sebelum.offset+10000&&
    m.offset<sebelum.offset+60000&&m.mula===sebelum.tamat);
   if(!calon.length)break;
   rantai.push(calon[0]);
  }
  return rantai;
 }
 // Set loceng ikut label REHAT TAHUN: setiap label rehat tahun
 // mempunyai rantaian masa selepas rehat dalam blok waktu berikutnya.
 // Varian rehat yang bermula lebih awal dalam blok label sama
 // (cth. Tahun 1) digunakan jika ada.
 const minitTeks=t=>parseInt(t.slice(0,2))*60+parseInt(t.slice(3));
 const setRehatTahun={};
 labelJadual.filter(l=>/REHAT/i.test(l.nama)&&/TAHUN/i.test(l.penuh)).forEach(l=>{
  const tahunSenarai=(l.penuh.match(/TAHUN\s*([0-9,&\s]+)/i)||[])[1]||'';
  const tahun=tahunSenarai.replace(/[^0-9]/g,'').split('');
  if(!tahun.length)return;
  const tempoh=minitTeks(l.tamat)-minitTeks(l.mula);
  const varian=semuaMasaBlok.filter(m=>Math.abs(m.offset-l.offset)<2000&&
   fmtMasa(m.mula)!==l.mula&&m.tamat-m.mula===tempoh&&m.mula<minitTeks(l.mula));
  const rehat=varian.length?varian.sort((a,b)=>a.mula-b.mula)[0]
   :{offset:l.offset,mula:minitTeks(l.mula),tamat:minitTeks(l.tamat)};
  const selepas=rantaianDari(rehat).slice(1);
  if(selepas.length)tahun.forEach(t=>{setRehatTahun[t]={label:l, rehat,selepas};});
 });
 let rantaiPra=null;
 if(rantaianMasa.length){
  const mulaUtama=rantaianMasa[0];
  const calonPra=semuaMasaBlok.filter(m=>Math.abs(m.offset-mulaUtama.offset)<3000&&m.mula>mulaUtama.mula);
  if(calonPra.length){
   const r=rantaianDari(calonPra.sort((a,b)=>b.mula-a.mula)[0]);
   if(r.length>=4)rantaiPra=r;
  }
 }
 const masaKelas={},labelMasaKelas={};
 // Amaran jika ada rantaian loceng tambahan yang tidak terpetak kepada
 // mana-mana kelas, supaya masa tidak senyap-senyap salah.
 if(rantaianMasa.length){
  const mulaUtama=rantaianMasa[0];
  const calonLain=semuaMasaBlok.filter(m=>Math.abs(m.offset-mulaUtama.offset)<3000&&
   m.mula!==mulaUtama.mula&&!(rantaiPra&&m.offset===rantaiPra[0].offset));
  const rantaiLain=calonLain.map(m=>rantaianDari(m)).filter(r=>r.length>=4);
  if(rantaiLain.length)amaran.push('Ada '+rantaiLain.length+' set masa loceng tambahan dalam fail yang belum dapat dipetakan kepada kelas tertentu. Semak masa jadual kelas yang guna loceng khas lawan jadual asal sekolah.');
 }
 kelasNama.forEach(namaKelas=>{
  const mk={};let labelMk=null;
  if(/^PRA\b/i.test(namaKelas)&&rantaiPra){
   rantaiPra.forEach((m,i)=>{mk[i+1]={mula:fmtMasa(m.mula),tamat:fmtMasa(m.tamat)};});
   labelMk=labelJadual.map(l=>({nama:l.nama,penuh:l.penuh,mula:l.mula,tamat:l.tamat}));
  }else if(setRehatTahun[(namaKelas.match(/^(\d)/)||[])[1]]){
   const setT=setRehatTahun[(namaKelas.match(/^(\d)/)||[])[1]];
   for(let w=1;w<=waktuMaks;w++)if(masa[w])mk[w]={...masa[w]};
   const mulaRehat=setT.rehat.mula;
   for(let w=1;w<=waktuMaks;w++){
    if(!mk[w])continue;
    const mulaW=minitTeks(mk[w].mula),tamatW=minitTeks(mk[w].tamat);
    if(mulaW<mulaRehat&&tamatW>mulaRehat)mk[w].tamat=fmtMasa(mulaRehat);
   }
   let wSelepas=1;
   while(wSelepas<=waktuMaks&&mk[wSelepas]&&minitTeks(mk[wSelepas].tamat)<=setT.rehat.tamat)wSelepas++;
   setT.selepas.forEach((m,i)=>{
    if(wSelepas+i<=waktuMaks)mk[wSelepas+i]={mula:fmtMasa(m.mula),tamat:fmtMasa(m.tamat)};
   });
   labelMk=labelJadual.map(l=>l===setT.label
    ?{nama:l.nama,penuh:l.penuh,mula:fmtMasa(setT.rehat.mula),tamat:fmtMasa(setT.rehat.tamat)}
    :{nama:l.nama,penuh:l.penuh,mula:l.mula,tamat:l.tamat});
  }
  if(Object.keys(mk).length){masaKelas[namaKelas]=mk;labelMasaKelas[namaKelas]=labelMk;}
 });
 /* ---- nama sekolah, tahun, alamat ---- */
 function medanSekolah(penanda){
  const s=teks(0,b.length), i=s.indexOf(penanda);
  if(i<0)return '';
  const ln=b[i+penanda.length];
  if(!ln||ln>120||i+penanda.length+1+ln>b.length||!bolehCetak(i+penanda.length+1,ln))return '';
  return teks(i+penanda.length+1,ln).trim();
 }
 const sekolah=medanSekolah('#1166'), tahun=medanSekolah('#1167');
 const alamat=[medanSekolah('#3149'),medanSekolah('#3150')].filter(Boolean).join(', ');

 // Kad + pelajaran asal (v47): untuk bina semula jadual utama app
 // tepat seperti susunan asal fail, kad demi kad, tanpa solver.
 const bilikSah=idx=>(idx>=0&&idx<bilikNama.length)?bilikNama[idx]:'';
 const pelajaranAsal=pelajaran.map((p,i)=>({
  subjek:subjek[p.subjek],subjekIdx:p.subjek,
  guru:p.guru.map(gi=>guru[gi].singkat),
  kelas:[...new Set(p.kumpulan.map(ki=>kelasNama[kumpulan[ki].kelas]))],
  kumpulan:p.kumpulan.map(ki=>({kelas:kelasNama[kumpulan[ki].kelas],nama:kumpulan[ki].seluruh?'':(kumpulan[ki].nama||'')})),
  bilik:(p.bilik||[]).map(bilikSah).filter(Boolean)[0]||'',
  tempohKad:Math.min(5,Math.max(1,p.tempohKad||1)),
  bilKad:kad.filter(k=>k.pelajaran===i).length,
  bilKadBelumLetak:kadBelumLetak.filter(k=>k.pelajaran===i).length,
  jumlahKad:kad.filter(k=>k.pelajaran===i).length+kadBelumLetak.filter(k=>k.pelajaran===i).length
 }));
 const kadAsal=kad.map(k=>{
  const p=pelajaranAsal[k.pelajaran];
  return {pelajaran:k.pelajaran,hari:hari[Math.log2(k.hariBit)],waktu:k.waktu,tempoh:p.tempohKad,
   subjek:p.subjek,subjekIdx:p.subjekIdx,guru:p.guru.slice(),kelas:p.kelas.slice(),
   kumpulan:p.kumpulan.map(x=>({...x})),bilik:bilikSah(k.bilik)||p.bilik};
 });
 const kadBelumLetakSenarai=kadBelumLetak.map(k=>{const p=pelajaranAsal[k.pelajaran];return {pelajaran:k.pelajaran,tempoh:p.tempohKad,subjek:p.subjek,subjekIdx:p.subjekIdx,guru:p.guru.slice(),kelas:p.kelas.slice(),kumpulan:p.kumpulan.map(x=>({...x})),bilik:p.bilik};});
 if(kadBelumLetakSenarai.length)amaran.push(kadBelumLetakSenarai.length+' kad belum masuk jadual dikesan: '+kadBelumLetakSenarai.map(k=>k.subjek+' '+k.kelas.join(', ')+(k.guru.length?' ('+k.guru.join(', ')+')':'')+' — '+k.tempoh+' waktu').join('; ')+'. Kad ini dimasukkan dalam kiraan pelajaran/Jana, bukan dibuang.');
 const kumpulanKelas={};
 kumpulan.forEach(k=>{
  if(k.seluruh||!k.nama)return;
  const namaK=kelasNama[k.kelas];
  (kumpulanKelas[namaK]=kumpulanKelas[namaK]||[]).push(k.nama);
 });

 // Rekod hubungan kad (v47): kekangan penjana asal yang tersimpan
 // berteks dalam fail, disahkan merentas beberapa fail contoh.
 // Struktur selepas teks (i32): [bilKelas, indeksKelas..., bilSubjek,
 // indeksSubjek..., kodJenis]. Kod: 0 tidak boleh diikut, 1 tidak
 // boleh hari sama, 4 agihan hari berturutan, 5 mesti ikut,
 // 8 mesti satu hari, 14 waktu sama setiap hari. Rekod yang coraknya
 // tidak sepadan teks/kod ditolak — tidak diteka.
 const hubunganKad=[];
 {
  const i32=o=>(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24));
  const JENIS={0:'tidakBolehDiikut',1:'tidakHariSama',4:'agihanBerturutan',5:'mestiIkut',8:'mestiHariSama',14:'waktuSama'};
  const frasa=t=>{t=t.toLowerCase();
   if(/cannot be the same day|tidak boleh pada hari yang sama/.test(t))return 'tidakHariSama';
   if(/cannot follow|tidak boleh diikut/.test(t))return 'tidakBolehDiikut';
   if(/must follow|mesti ikut|harus ikut/.test(t))return 'mestiIkut';
   if(/must be in one day|mesti[^.]*satu hari/.test(t))return 'mestiHariSama';
   if(/same period each day|waktu yang sama setiap hari/.test(t))return 'waktuSama';
   if(/agihan|hari berturutan/.test(t))return 'agihanBerturutan';
   return null;};
  const strs=[];let str='',st=0;
  for(let i=0;i<=b.length;i++){const c=i<b.length?b[i]:0;
   if(c>=32&&c<=126){if(!str)st=i;str+=String.fromCharCode(c);}
   else{if(str.length>=20)strs.push({o:st,s:str});str='';}}
  const nampak=new Set();
  for(const x of strs){
   if(!x.s.includes('  -  '))continue;
   const bahagian=x.s.split('  -  ');
   if(bahagian.length<3)continue;
   const jenis=frasa(bahagian.slice(2).join('  -  '));
   if(!jenis)continue;
   const a=[];for(let i=0;i<40;i++)a.push(i32(x.o+x.s.length+i*4));
   const bilKelas=a[0];
   if(bilKelas<0||bilKelas>40)continue;
   const kelasIdx=a.slice(1,1+bilKelas);
   if(!kelasIdx.every(v=>v>=0&&v<kelasNama.length))continue;
   const bilSubjek=a[1+bilKelas];
   if(bilSubjek<0||bilSubjek>4)continue;
   const subjekIdx=a.slice(2+bilKelas,2+bilKelas+bilSubjek);
   if(!subjekIdx.every(v=>v>=0&&v<subjek.length))continue;
   const kodJenis=a[2+bilKelas+bilSubjek];
   if(JENIS[kodJenis]!==jenis)continue;
   const teks=x.s.replace(/^[^A-Za-z0-9]+/,'').trim();
   let param=0;
   if(jenis==='agihanBerturutan'){const m=teks.match(/(\d+)\s*hari berturutan/i);param=m?+m[1]:2;}
   const kunci=jenis+'|'+subjekIdx.join(',')+'|'+kelasIdx.join(',');
   if(nampak.has(kunci))continue;
   nampak.add(kunci);
   hubunganKad.push({jenis,subjekIdx,kelasIdx,semuaKelas:bilKelas===0,param,teks});
  }
 }
 // Baris matriks ikut turutan hari persekolahan dalam fail (baris 0 = hari pertama), disahkan lawan kad asal merentas fail contoh.
 const kelasMasaTerkunci={};
 kelasMentah.forEach((k,ki)=>{
  if(!k.matriksMasa)return;
  const senarai=[];
  hari.forEach((h,di)=>{const baris=k.matriksMasa[di];if(!baris)return;
   baris.forEach((kod,w)=>{if(kod===0&&w<20)senarai.push({hari:h,hariIndeks:di,waktu:w+1});});});
  kelasMasaTerkunci[kelasNama[ki]]=senarai;
 });
 return {
  guru,hari,waktu,free,kelas,masa,masaKelas,labelMasaKelas,slotJadual,kadAsal,kadBelumLetakSenarai,pelajaranAsal,kumpulanKelas,hubunganKad,kelasMasaTerkunci,
  labelJadual:labelJadual.map(({nama,penuh,mula,tamat})=>({nama,penuh,mula,tamat})),
  subjekSenarai:subjekMentah.map((x,i)=>({nama:x.nama,singkat:subjek[i]})),
  kelasSenarai:kelasNama,guruKelas,bilikSenarai:bilikNama,
  sumber:'failjadual',sekolah,tahun,alamat,amaran,hariAndaian,
  ringkasan:{guru:guru.length,kelas:kelasNama.length,subjek:subjek.length,bilik:bilikNama.length,
   kad:kad.length+kadBelumLetak.length,kadSudahLetak:kad.length,kadBelumLetak:kadBelumLetak.length,slot:kelas.length,masa:Object.keys(masa).length,label:labelJadual.length},
  dimuat:new Date().toLocaleString('ms-MY')
 };
}

const api={huraiFailJadual};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.FailJadualParser=api;
})(typeof globalThis!=='undefined'?globalThis:this);
