// Mô phỏng tối thiểu SpreadsheetApp/PropertiesService/... đủ cho script Quản lý Đặt Kính.
'use strict';
const COPY_MERGES = process.env.COPY_MERGES === '1';

function colA1(c){let s='';for(;c>0;c=Math.floor((c-1)/26))s=String.fromCharCode(65+(c-1)%26)+s;return s;}
function blank(){return {v:'',f:'',fmt:null,note:''};}

function makeEnv(fixture, ui){
  const stats={calls:0};
  const tick=()=>{stats.calls++;};
  const props=new Map();
  const triggers=[];
  let nextSheetId=100;
  const ss={sheets:[],active:null,activeRange:null,toasts:[]};

  class Sheet{
    constructor(name,id){this.name=name;this.id=id;this.rows=[];this.maxCols=26;this.merges=[];this.hidden=false;}
    cell(r,c){while(this.rows.length<r)this.rows.push([]);const row=this.rows[r-1];while(row.length<c)row.push(blank());return row[c-1];}
    peek(r,c){const row=this.rows[r-1];return row&&row[c-1]||blank();}
    getRange(a,b,c,d){tick();
      if(typeof a==='string'){const m=a.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);const col=s=>s.split('').reduce((x,ch)=>x*26+ch.charCodeAt(0)-64,0);
        const r1=+m[2],c1=col(m[1]),r2=m[4]?+m[4]:r1,c2=m[3]?col(m[3]):c1;return new Range(this,r1,c1,r2-r1+1,c2-c1+1);}
      if(!(a>=1&&b>=1))throw new Error('Bad range '+a+','+b);
      const nr=c===undefined?1:c,nc=d===undefined?1:d;if(nr<1||nc<1)throw new Error('Range rows/cols must be >=1: '+nr+'x'+nc);
      return new Range(this,a,b,nr,nc);}
    getLastRow(){tick();for(let r=this.rows.length;r>=1;r--)if(this.rows[r-1].some(x=>x.v!==''&&x.v!==null||x.f))return r;return 0;}
    getLastColumn(){tick();let m=0;for(const row of this.rows)row.forEach((x,i)=>{if(x.v!==''&&x.v!==null||x.f)m=Math.max(m,i+1);});return m;}
    getMaxColumns(){tick();return this.maxCols;}
    insertColumnsAfter(c,n){tick();this.maxCols+=n;}
    getSheetId(){return this.id;}
    getParent(){return SS;}
    getMaxRows(){tick();return Math.max(this.rows.length,1000);}
    getName(){return this.name;}
    hideSheet(){tick();this.hidden=true;}
    setColumnWidth(){tick();}
    getActiveRange(){tick();return ss.activeRange;}
    insertRowsBefore(r,n){tick();while(this.rows.length<r-1)this.rows.push([]);
      this.rows.splice(r-1,0,...Array.from({length:n},()=>[]));
      for(const m of this.merges){if(m.r1>=r){m.r1+=n;m.r2+=n;}else if(m.r2>=r){m.r2+=n;}}}
    deleteRows(r,n){tick();this.rows.splice(r-1,n);const last=r+n-1;
      const map=x=>x<r?x:(x>last?x-n:null);
      this.merges=this.merges.map(m=>{let a=m.r1,b=m.r2;
        const keep=[];for(let x=a;x<=b;x++){const y=map(x);if(y!==null)keep.push(y);}
        if(!keep.length)return null;return {...m,r1:Math.min(...keep),r2:Math.max(...keep)};})
        .filter(m=>m&&!(m.r1===m.r2&&m.c1===m.c2));}
  }
  const inter=(m,r1,c1,r2,c2)=>!(m.r2<r1||m.r1>r2||m.c2<c1||m.c1>c2);
  const inside=(m,r1,c1,r2,c2)=>m.r1>=r1&&m.r2<=r2&&m.c1>=c1&&m.c2<=c2;
  class Range{
    constructor(sh,r,c,nr,nc){this.sh=sh;this.r=r;this.c=c;this.nr=nr;this.nc=nc;}
    get r2(){return this.r+this.nr-1;} get c2(){return this.c+this.nc-1;}
    each(fn){const out=[];for(let i=0;i<this.nr;i++){const row=[];for(let j=0;j<this.nc;j++)row.push(fn(this.r+i,this.c+j,i,j));out.push(row);}return out;}
    getValues(){tick();return this.each((r,c)=>{const x=this.sh.peek(r,c);return x.v;});}
    getDisplayValues(){tick();return this.each((r,c)=>{const x=this.sh.peek(r,c);return x.v===null?'':String(x.v);});}
    getValue(){tick();return this.sh.peek(this.r,this.c).v;}
    getDisplayValue(){tick();const v=this.sh.peek(this.r,this.c).v;return v===null||v===undefined?'':String(v);}
    getFormula(){tick();return this.sh.peek(this.r,this.c).f;}
    canEdit(){tick();return !(typeof globalThis!=='undefined'&&SS.__readOnly);}
    setValue(v){tick();const x=this.sh.cell(this.r,this.c);x.v=v;x.f='';return this;}
    setValues(a){tick();if(a.length!==this.nr||a.some(r=>r.length!==this.nc))throw new Error('setValues size mismatch');this.each((r,c,i,j)=>{const x=this.sh.cell(r,c);x.v=a[i][j];x.f='';});return this;}
    clearContent(){tick();this.each((r,c)=>{const x=this.sh.cell(r,c);x.v='';x.f='';});return this;}
    getFormulasR1C1(){tick();return this.each((r,c)=>this.sh.peek(r,c).f);}
    getFormulas(){tick();return this.each((r,c)=>this.sh.peek(r,c).f);}
    setFormulasR1C1(a){tick();if(a.length!==this.nr||a.some(r=>r.length!==this.nc))throw new Error('setFormulasR1C1 size mismatch');
      this.each((r,c,i,j)=>{const x=this.sh.cell(r,c);x.f=a[i][j];x.v='';});return this;}
    setFormula(f){tick();const x=this.sh.cell(this.r,this.c);x.f=f;x.v='';return this;}
    getMergedRanges(){tick();return this.sh.merges.filter(m=>inter(m,this.r,this.c,this.r2,this.c2)).map(m=>{const g=new Range(this.sh,m.r1,m.c1,m.r2-m.r1+1,m.c2-m.c1+1);return g;});}
    breakApart(){tick();this.sh.merges=this.sh.merges.filter(m=>!inter(m,this.r,this.c,this.r2,this.c2));return this;}
    addMerge(r1,c1,r2,c2){
      for(const m of this.sh.merges)if(inter(m,r1,c1,r2,c2)&&!inside(m,r1,c1,r2,c2))throw new Error('You must select all cells in a merged range to merge or unmerge them.');
      this.sh.merges=this.sh.merges.filter(m=>!inside(m,r1,c1,r2,c2));
      this.sh.merges.push({r1,c1,r2,c2});
      for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)if(r!==r1||c!==c1){const x=this.sh.cell(r,c);x.v='';x.f='';}
    }
    mergeVertically(){tick();for(let c=this.c;c<=this.c2;c++)this.addMerge(this.r,c,this.r2,c);return this;}
    mergeAcross(){tick();for(let r=this.r;r<=this.r2;r++)this.addMerge(r,this.c,r,this.c2);return this;}
    isPartOfMerge(){tick();return this.sh.merges.some(m=>inter(m,this.r,this.c,this.r2,this.c2));}
    copyTo(dest,type,transposed){tick();
      if(type!=='PASTE_FORMAT')throw new Error('only PASTE_FORMAT');
      // Mô phỏng: chép đúng kích thước nguồn tại góc trên-trái của đích; nếu đích là bội số thì lặp lại.
      const tr=dest.nr>=this.nr&&dest.nr%this.nr===0?dest.nr/this.nr:1, tc=dest.nc>=this.nc&&dest.nc%this.nc===0?dest.nc/this.nc:1;
      for(const m of this.sh.merges)if(inter(m,this.r,this.c,this.r2,this.c2)&&!inside(m,this.r,this.c,this.r2,this.c2))throw new Error("You can't copy part of a merged cell");
      const src=this.each((r,c)=>this.sh.peek(r,c).fmt);
      const srcMerges=COPY_MERGES?this.sh.merges.filter(m=>inside(m,this.r,this.c,this.r2,this.c2)).map(m=>({...m})):[];
      for(let a=0;a<tr;a++)for(let b=0;b<tc;b++){
        const R=dest.r+a*this.nr,C=dest.c+b*this.nc;
        for(let i=0;i<this.nr;i++)for(let j=0;j<this.nc;j++)dest.sh.cell(R+i,C+j).fmt=src[i][j];
        if(COPY_MERGES){
          dest.sh.merges=dest.sh.merges.filter(m=>!inside(m,R,C,R+this.nr-1,C+this.nc-1));
          for(const m of srcMerges)dest.sh.merges.push({r1:m.r1-this.r+R,r2:m.r2-this.r+R,c1:m.c1-this.c+C,c2:m.c2-this.c+C});
        }
      }
    }
    getRow(){return this.r;} getNumRows(){return this.nr;} getColumn(){return this.c;} getNumColumns(){return this.nc;}
    getLastRow(){return this.r2;}
    getA1Notation(){const a=colA1(this.c)+this.r;return this.nr===1&&this.nc===1?a:a+':'+colA1(this.c2)+this.r2;}
    getSheet(){return this.sh;}
    getCell(i,j){tick();return new Range(this.sh,this.r+i-1,this.c+j-1,1,1);}
    isChecked(){tick();return this.sh.peek(this.r,this.c).v===true;}
    uncheck(){tick();this.sh.cell(this.r,this.c).v=false;return this;}
    getNote(){tick();return this.sh.peek(this.r,this.c).note||'';}
    setNote(n){tick();this.sh.cell(this.r,this.c).note=n;return this;}
    clearNote(){tick();this.sh.cell(this.r,this.c).note='';return this;}
    setBackground(){tick();return this;} setFontWeight(){tick();return this;} setFontColor(){tick();return this;}
    setWrap(){tick();return this;} setNumberFormat(){tick();return this;} getDataValidation(){tick();return null;} getDataValidations(){tick();return this.each(()=>null);} setDataValidation(){tick();return this;} insertCheckboxes(){tick();this.each((r,c)=>{this.sh.cell(r,c).v=false;});return this;}
  }

  // Dựng bảng từ fixture
  for(const s of fixture.sheets){const sh=new Sheet(s.name,s.id);
    s.cells.forEach(([r,c,v,f,fmt])=>{const x=sh.cell(r,c);x.v=v;x.f=f||'';x.fmt=fmt||null;});
    sh.merges=s.merges.map(m=>({...m}));ss.sheets.push(sh);}
  ss.active=ss.sheets[0];

  const SS={
    getSheetByName(n){tick();return ss.sheets.find(s=>s.name===n)||null;},
    getActiveSheet(){return ss.active;},
    getNumSheets(){return ss.sheets.length;},
    getName(){return 'File khách thử';},
    getSpreadsheetTimeZone(){return 'Asia/Ho_Chi_Minh';},
    insertSheet(n){tick();const sh=new Sheet(n,nextSheetId++);ss.sheets.push(sh);return sh;},
    toast(m){tick();ss.toasts.push(String(m));},
    setActiveSheet(sh){tick();ss.active=sh;},
    getId(){return 'SSID';},
  };
  const Button={OK:'OK',CANCEL:'CANCEL',YES:'YES',NO:'NO'};
  const uiObj={Button,ButtonSet:{OK:'OK',OK_CANCEL:'OK_CANCEL',YES_NO:'YES_NO'},
    alert(t,m,b){ui.log.push(['alert',t,m]);if(b===undefined)return Button.OK;const x=ui.next('alert',t);return x===undefined?Button.YES:x;},
    prompt(t,m,b){ui.log.push(['prompt',t,m]);const x=ui.next('prompt',t);if(x===null)return {getSelectedButton:()=>Button.CANCEL,getResponseText:()=>''};
      return {getSelectedButton:()=>Button.OK,getResponseText:()=>String(x)};},
    createMenu(){const o={addItem:()=>o,addSeparator:()=>o,addToUi:()=>{}};return o;}};
  class FixedDate extends Date{constructor(...a){super(...(a.length?a:[Date.UTC(2026,11,5)]));}}
  const ctx={
    console:{log(){},error(){},warn(){}},
    Date:FixedDate,
    SpreadsheetApp:{getActiveSpreadsheet:()=>SS,openById:id=>{if(id!=='SSID'&&id!=='FILE_KHACH_THU_01')throw new Error('Không mở được file '+id);return SS;},getActiveSheet:()=>ss.active,getUi:()=>{if(ui.noUi)throw new Error('Cannot call SpreadsheetApp.getUi() from this context.');return uiObj;},
      CopyPasteType:{PASTE_FORMAT:'PASTE_FORMAT'},DataValidationCriteria:{VALUE_IN_LIST:'VALUE_IN_LIST'},flush(){},
      newDataValidation(){const v={setAllowInvalid:()=>v,requireValueInList:()=>v,build:()=>({})};return v;}},
    PropertiesService:{getDocumentProperties:()=>({
      getProperty(k){tick();return props.has(k)?props.get(k):null;},
      setProperty(k,v){tick();props.set(k,String(v));},
      getProperties(){tick();return Object.fromEntries(props);},
      setProperties(o,del){tick();if(del)props.clear();for(const[k,v]of Object.entries(o))props.set(k,String(v));},
      deleteProperty(k){tick();props.delete(k);}})},
    LockService:{getDocumentLock:()=>({tryLock:()=>!ui.lockBusy,waitLock:()=>{if(ui.lockBusy)throw new Error('Lock timeout');},releaseLock(){}}),getScriptLock:()=>null},
    ScriptApp:{getUserTriggers:()=>triggers.map(h=>({getHandlerFunction:()=>h})),newTrigger(h){const t={forSpreadsheet:()=>t,onEdit:()=>t,create:()=>{triggers.push(h);return {};}};return t;}},
  };
  return {ctx,ss,props,stats,triggers,Range,
    select(sheetName,r,nr){const sh=ss.sheets.find(s=>s.name===sheetName);ss.active=sh;ss.activeRange=new Range(sh,r,1,nr||1,1);},
    sheet(n){return ss.sheets.find(s=>s.name===n);},
    dump(){const out={};for(const sh of ss.sheets){
      const rows=sh.rows.map(r=>r.map(x=>[x.v,x.f,x.fmt,x.note||''])).map(r=>{while(r.length&&r[r.length-1].every(v=>v===''||v===null))r.pop();return r;});
      while(rows.length&&!rows[rows.length-1].length)rows.pop();
      out[sh.name]={rows,merges:sh.merges.map(m=>[m.r1,m.c1,m.r2,m.c2].join(',')).sort(),hidden:sh.hidden,maxCols:sh.maxCols};}
      out.__props=Object.fromEntries([...props].sort());out.__triggers=triggers.slice();return out;}};
}
module.exports={makeEnv};
