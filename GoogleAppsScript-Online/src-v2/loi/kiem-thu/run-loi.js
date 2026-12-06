// So sánh bản File Mẫu trước Cách A (ban-cu/) với vỏ file-mau/ + thư viện TKLoi (loi/) trên cùng chuỗi thao tác.
// Chạy: node src-v2/loi/kiem-thu/run-loi.js   (phải ra 0 lỗi ở mọi lượt trước khi clasp push thư viện)
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert');
const SRC=process.argv[2]||path.resolve(__dirname,'../..'); // .../src-v2 (mặc định: thư mục cha của loi/)
const OLD=[__dirname+'/ban-cu/Mã.gs.txt',__dirname+'/ban-cu/DieuKhienDienThoai_BoSung.gs.txt']; // Mã.gs 06-12 trước Cách A
const NEW=[SRC+'/file-mau/Mã.gs',SRC+'/file-mau/DieuKhienDienThoai_BoSung.gs'];
const LIB=[SRC+'/loi/LoiHang.gs',SRC+'/loi/LoiDienThoai.gs'];
const NAMES=['Bảng Số Liệu Gốc','Bảng Đặt Hàng Nhà Máy','Bảng Chốt Báo Giá Khách Hàng','In Bảng Kê','Biên Bản'];
const BN='__QLDK_BO_NHO__', MARK='QLDK__DA_CHUYEN_BO_NHO';
let makeEnv;
function loadPlain(files,env){const ctx=vm.createContext(env.ctx);vm.runInContext(files.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'),ctx,{filename:path.basename(files[0])});return ctx;}
function libFor(env){
  if(env.lib)return env.lib;
  const sp=new Map();let uuid=0;
  const lctx=vm.createContext(Object.assign({},env.ctx,{
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>sp.has(k)?sp.get(k):null,setProperty:(k,v)=>{sp.set(k,String(v));},deleteProperty:k=>{sp.delete(k);}}),
      getDocumentProperties:()=>{throw new Error('THƯ VIỆN KHÔNG ĐƯỢC DÙNG Document Properties');}},
    LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}}),getDocumentLock:()=>{throw new Error('THƯ VIỆN KHÔNG DÙNG getDocumentLock');}},
    Utilities:{getUuid:()=>'u'+(++uuid),sleep(){}}}));
  vm.runInContext(LIB.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n'),lctx,{filename:'TKLoi'});
  const names=vm.runInContext('Object.keys(this)',lctx).filter(k=>typeof lctx[k]==='function'&&!/_$/.test(k));
  const api={};for(const k of names)api[k]=lctx[k];
  env.lib={api,sp,lctx};return env.lib;
}
function loadNew(env){const lib=libFor(env);const ctx=vm.createContext(Object.assign({},env.ctx,{TKLoi:lib.api}));vm.runInContext(NEW.map(f=>fs.readFileSync(f,'utf8')).join(';'+String.fromCharCode(10)),ctx,{filename:'vo'});return ctx;}
function storeMap(env){const sh=env.sheet(BN);const m={};if(!sh)return m;for(const row of sh.rows){if(row[0]&&row[0].v!==''&&row[0].v!==undefined)m[row[0].v]=JSON.parse(row[1].v);}return m;}
function normNew(d,env,keepDocProps){
  const m=storeMap(env);delete m[MARK];delete d[BN];
  if(!keepDocProps)assert.deepStrictEqual(d.__props,{},'bản mới không được ghi Document Properties');
  d.__props=Object.fromEntries(Object.entries(m).sort());return d;
}
const {fixture}=require('./chung');
function makeUi(){const ui={log:[],queue:[],lockBusy:false,noUi:false,next(kind,t){if(!ui.queue.length)return undefined;return ui.queue.shift();}};return ui;}

function phone(env,ctx,b2,b3,b4,b5){
  const tab=env.sheet('Thao tác điện thoại');
  [[2,b2],[3,b3],[4,b4],[5,b5]].forEach(([r,v])=>{const x=tab.cell(r,2);x.v=v;x.f='';});
  tab.cell(6,2).v=true;
  ctx.qldkDtNhanLenh({value:'TRUE',range:new env.Range(tab,6,2,1,1)});
}
const STEPS=[
  ['menu Thêm 3 hàng giữa T2',(e,c,u)=>{e.select(NAMES[0],17);u.queue=['3','YES'];c.themHang();}],
  ['menu Thêm 1 hàng đầu T1',(e,c,u)=>{e.select(NAMES[0],13);u.queue=['1','YES'];c.themHang();}],
  ['menu Thêm 2 hàng tại TỔNG (nhóm Phủ Bì cuối)',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['2','YES'];c.themHang();}],
  ['menu Thêm: hủy ở prompt số hàng',(e,c,u)=>{e.select(NAMES[0],14);u.queue=[null];c.themHang();}],
  ['menu Thêm: không đồng ý xác nhận',(e,c,u)=>{e.select(NAMES[0],14);u.queue=['2','NO'];c.themHang();}],
  ['menu Thêm: số hàng sai',(e,c,u)=>{e.select(NAMES[0],14);u.queue=['abc'];c.themHang();}],
  ['menu Thêm: đứng sai sheet',(e,c,u)=>{e.select(NAMES[1],14);u.queue=['2','YES'];c.themHang();}],
  ['menu Xóa 2 hàng giáp T1/T2',(e,c,u)=>{e.select(NAMES[0],16,2);u.queue=['YES'];c.xoaHang();}],
  ['menu Xóa: không đồng ý',(e,c,u)=>{e.select(NAMES[0],14,1);u.queue=['NO'];c.xoaHang();}],
  ['menu Xóa Hàng Thừa',(e,c,u)=>{e.select(NAMES[0],13);u.queue=['YES'];c.xoaHangThua();}],
  ['menu Xóa Hàng Thừa lần 2 (không còn)',(e,c,u)=>{e.select(NAMES[0],13);u.queue=['YES'];c.xoaHangThua();}],
  ['menu Xóa cả nhóm Phủ Bì',(e,c,u)=>{const g=c.nhomGoc_(e.sheet(NAMES[0]),c.timDongTong_(e.sheet(NAMES[0])));const p=g.find(x=>x.loai==='phubi');e.select(NAMES[0],p.start,p.end-p.start+1);u.queue=['YES'];c.xoaHang();}],
  ['menu Thêm 37 hàng tại TỔNG, chọn 2 = tạo lại Phủ Bì',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['37','2','YES'];c.themHang();}],
  ['menu Thêm 5 hàng tại TỔNG? (nhóm cuối Phủ Bì)',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['5','YES'];c.themHang();}],
  ['điện thoại Thêm 5 hàng trước 14',(e,c,u)=>phone(e,c,'Thêm hàng',14,5,'')],
  ['điện thoại Thêm: thiếu số',(e,c,u)=>phone(e,c,'Thêm hàng',14,'','')],
  ['điện thoại Xóa 14..16',(e,c,u)=>phone(e,c,'Xóa hàng',14,16,'')],
  ['điện thoại Xóa hàng thừa bước 1',(e,c,u)=>phone(e,c,'Xóa hàng thừa','','','')],
  ['điện thoại Xóa hàng thừa bước 2 (xác nhận)',(e,c,u)=>{const n=e.sheet('Thao tác điện thoại').peek(7,2).note.split(', ').length;phone(e,c,'Xóa hàng thừa',n,'','');}],
  ['điện thoại: không chọn lệnh',(e,c,u)=>phone(e,c,'',14,1,'')],
  ['menu Thêm 2 hàng tại TỔNG sau khi có lại nhóm thường cuối? (Xóa Phủ Bì trước)',(e,c,u)=>{
     const g=c.nhomGoc_(e.sheet(NAMES[0]),c.timDongTong_(e.sheet(NAMES[0])));const p=g.find(x=>x.loai==='phubi');
     if(p){e.select(NAMES[0],p.start,p.end-p.start+1);u.queue=['YES'];c.xoaHang();}
     const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['2','1','YES'];c.themHang();}],
  ['điện thoại Thêm tại TỔNG, chọn Phủ bì',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));phone(e,c,'Thêm hàng',t,3,'Phủ bì');}],
  ['menu Thiết lập mức trừ K5/K6',(e,c,u)=>{e.select(NAMES[0],13);u.queue=['YES'];c.thietLapMucTru();}],
  ['menu Lưu mẫu dự phòng',(e,c,u)=>{e.select(NAMES[0],13);c.luuMauDuPhong();}],
  ['menu Xóa hết dữ liệu',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],13,t-13);u.queue=['YES'];c.xoaHang();}],
  ['menu Thêm 4 hàng vào bảng rỗng, chọn 1',(e,c,u)=>{e.select(NAMES[0],13);u.queue=['4','1','YES'];c.themHang();}],
  ['menu Thêm 3 hàng tại TỔNG, chọn 2 (Phủ Bì)',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['3','2','YES'];c.themHang();}],
  ['menu Thêm: prompt nhóm để trống',(e,c,u)=>{
     const g=c.nhomGoc_(e.sheet(NAMES[0]),c.timDongTong_(e.sheet(NAMES[0])));const p=g.find(x=>x.loai==='phubi');
     e.select(NAMES[0],p.start,p.end-p.start+1);u.queue=['YES'];c.xoaHang();
     const t=c.timDongTong_(e.sheet(NAMES[0]));e.select(NAMES[0],t);u.queue=['2',''];c.themHang();}],
  ['điện thoại Xóa hết rồi Thêm vào bảng rỗng (Kính thường)',(e,c,u)=>{const t=c.timDongTong_(e.sheet(NAMES[0]));phone(e,c,'Xóa hàng',13,t-1,'');phone(e,c,'Thêm hàng',13,2,'Kính thường');}],
];


const norm=s=>JSON.parse(JSON.stringify(s).replace(/ sheet\./g,' Sheet.'));
function cmp(eo,uo,en,un,name,errO,errN,keepDoc){
  const dO=norm(eo.dump()),dN=norm(normNew(en.dump(),en,keepDoc));
  const lo=norm({ui:uo.log,t:eo.ss.toasts}),ln=norm({ui:un.log,t:en.ss.toasts});
  let why='';
  try{assert.deepStrictEqual(dN,dO);}catch(e){why='STATE '+e.message.slice(0,2500);}
  if(!why)try{assert.deepStrictEqual(ln,lo);}catch(e){why='UI '+e.message.slice(0,1500);}
  if(errO!==errN)why+=' ERR old='+errO+' new='+errN;
  uo.log.length=0;un.log.length=0;eo.ss.toasts.length=0;en.ss.toasts.length=0;
  return why;
}
function runAll(copyMerges,switchAt){
  process.env.COPY_MERGES=copyMerges?'1':'0';
  delete require.cache[require.resolve('./mock')];
  makeEnv=require('./mock').makeEnv;
  const uo=makeUi(),un=makeUi();
  const eo=makeEnv(fixture(),uo),en=makeEnv(fixture(),un);
  const co=loadPlain(OLD,eo);
  let cn=switchAt?loadPlain(OLD,en):loadNew(en);
  let fails=0,i=0;
  for(const [name,fn] of STEPS){
    if(switchAt&&i===switchAt){cn=loadNew(en);} // file cũ (bộ nhớ ở Document Properties) chuyển sang vỏ TKLoi
    let errO=null,errN=null;
    try{fn(eo,co,uo);}catch(e){errO=e.message;}
    try{fn(en,cn,un);}catch(e){errN=e.message;}
    const why=(switchAt&&i<switchAt)?'':cmp(eo,uo,en,un,name,errO,errN,!!switchAt);
    if(switchAt&&i<switchAt){uo.log.length=0;un.log.length=0;eo.ss.toasts.length=0;en.ss.toasts.length=0;}
    if(why){fails++;console.log('--- FAIL '+name+'\n'+why);}
    i++;
  }
  if(switchAt){const m=storeMap(en);assert.ok(m[MARK],'phải có dấu đã chuyển bộ nhớ');}
  console.log('COPY_MERGES='+(copyMerges?1:0)+(switchAt?' chuyển từ bản cũ sau bước '+switchAt:'')+': '+STEPS.length+' bước, fails = '+fails);
  return fails;
}
let f=0;
f+=runAll(false,0);f+=runAll(true,0);
for(const k of [3,8,13,24])f+=runAll(false,k);

// Khóa bận, cài điện thoại, gọi kiểu Web (không có hộp thoại, không có sheet đang mở).
{
  makeEnv=require('./mock').makeEnv;
  const u=makeUi();const e=makeEnv(fixture(),u);const c=loadNew(e);
  e.lib.sp.set('KHOA_SSID',JSON.stringify({phieu:'khac',het:Date.now()+60000}));
  phone(e,c,'Thêm hàng',14,1,'');
  const tab=e.sheet('Thao tác điện thoại');
  assert.strictEqual(tab.peek(6,2).v,false,'B6 phải được bỏ tích khi khóa bận');
  assert.match(String(tab.peek(7,2).v),/Đang có thao tác khác/);
  e.select(NAMES[0],14);u.queue=['1','YES'];c.themHang();
  assert.match(u.log[u.log.length-1][2],/Đang có thao tác khác chạy/,'menu báo bận');
  assert.strictEqual(e.sheet(NAMES[0]).rows.length,22,'bận thì không đổi gì');
  // Phiếu khóa hết hạn → được làm, và trả khóa sau khi xong
  e.lib.sp.set('KHOA_SSID',JSON.stringify({phieu:'khac',het:Date.now()-1}));
  u.queue=['1','YES'];c.themHang();
  assert.strictEqual(c.timDongTong_(e.sheet(NAMES[0])),23,'phiếu hết hạn: chạy được');
  assert.ok(!e.lib.sp.has('KHOA_SSID'),'xong phải trả khóa');
  // Lỗi giữa chừng vẫn trả khóa
  e.select(NAMES[1],14);u.queue=['1','YES'];c.themHang();
  assert.ok(!e.lib.sp.has('KHOA_SSID'),'lỗi vẫn trả khóa');
  c.caiTabDieuKhienDienThoai();
  if(e.triggers.length!==1)console.log('LOG',JSON.stringify(u.log.slice(-3)));
  assert.deepStrictEqual(e.triggers,['qldkDtNhanLenh']);
  // Kiểu Web: không có getUi, gọi thẳng lõi với file truyền vào
  u.noUi=true;
  const T=e.lib.api, ss=e.ctx.SpreadsheetApp.getActiveSpreadsheet();
  const kq=T.khoaFile(ss,()=>{const ban=T.moBan(ss,true),info=T.kiemTraBang(ban);
    return T.themHangCore(ban,info,13,2,()=>'1',()=>true);});
  assert.match(kq,/Đã thêm 2 hàng đồng bộ trên 5 Sheet/);
  const kq2=T.khoaFile(ss,()=>{const ban=T.moBan(ss,true),info=T.kiemTraBang(ban);
    return T.xoaHangCore(ban,info,T.timHangThua(ban.goc,info.tong));});
  assert.match(kq2,/Đã xóa \d+ hàng/);
  assert.ok(!e.lib.sp.has('KHOA_SSID'));
  // Hàm nội bộ (có "_") không lộ ra ngoài thư viện
  assert.ok(!('themHangCore_' in T)&&!('boNho_' in T)&&('themHangCore' in T));
  // [06-12] Dòng phụ kiện (tên ở cột Rộng, Cao trống) không bị coi là hàng thừa; dòng trống thật vẫn bị.
  {
    const u3=makeUi();const e3=makeEnv(fixture(),u3);const c3=loadNew(e3);const T3=e3.lib.api;
    const g=e3.sheet(NAMES[0]);const x=g.cell(15,3);x.v='Tay nắm';x.f='';
    assert.strictEqual(JSON.stringify(T3.timHangThua(g,22)),"[21]",'hàng 15 (phụ kiện) phải được giữ, hàng 21 trống thì xóa');
    const y=g.cell(21,3);y.v='0';assert.strictEqual(JSON.stringify(T3.timHangThua(g,22)),"[21]",'chữ "0" không phải tên phụ kiện');
  }
  console.log('Khóa bận / trả khóa / cài điện thoại / gọi kiểu Web / ẩn hàm nội bộ / giữ dòng phụ kiện: OK');
}
process.exit(f?1:0);
