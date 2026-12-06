// Bảng giả lập dùng chung cho run-loi.js và run-web.js: 5 sheet, nhóm T1 (13–15), T2 (16–19), Phủ Bì (20–21), TỔNG ở 22.
'use strict';
const NAMES=['Bảng Số Liệu Gốc','Bảng Đặt Hàng Nhà Máy','Bảng Chốt Báo Giá Khách Hàng','In Bảng Kê','Biên Bản'];
function fixture(){
  const groups=[{name:'T1',rows:[13,14,15],loai:'thuong'},{name:'T2',rows:[16,17,18,19],loai:'thuong'},{name:'Phủ Bì (Không trừ) 1',rows:[20,21],loai:'phubi'}];
  const tong=22;
  const sheets=NAMES.map((name,si)=>{
    const cells=[[1,1,'TIÊU ĐỀ '+name]];const merges=[];
    for(let c=1;c<=12;c++)cells.push([12,c,'H'+c]);
    let stt=1;
    for(const g of groups){
      for(const r of g.rows){
        const t=g.loai, fm=c=>'fmt-'+si+'-'+t+'-'+c;
        cells.push([r,1,stt++,'',fm(1)]);
        cells.push([r,2,r===g.rows[0]?(si===0?g.name:g.name+' / S'+si):'','',fm(2)]);
        if(si===0){
          const blankDim=(r===15||r===21);
          cells.push([r,3,blankDim?'':1000+r,'',fm(3)]);cells.push([r,4,blankDim?'':(r===18?'0':2000+r),'',fm(4)]);
        }else{
          cells.push([r,3,'',t==='thuong'?"='Bảng Số Liệu Gốc'!RC-15":"='Bảng Số Liệu Gốc'!RC",fm(3)]);
          cells.push([r,4,'',t==='thuong'?"='Bảng Số Liệu Gốc'!RC-15":"='Bảng Số Liệu Gốc'!RC",fm(4)]);
        }
        cells.push([r,5,'','=RC[-2]*RC[-1]/1000000',fm(5)]);
        cells.push([r,6,t==='thuong'?'Kính 10ly':'Phủ bì','',fm(6)]);
        cells.push([r,7,'',si===2?'=RC[-2]*R5C11':'=RC[-2]',fm(7)]);
        cells.push([r,8,'cường lực','',fm(8)]);cells.push([r,9,'','',fm(9)]);
        merges.push({r1:r,c1:8,r2:r,c2:9});
        cells.push([r,10,'','=RC[-3]+1',fm(10)]);
        cells.push([r,11,'ghi chú','',fm(11)]);
        cells.push([r,12,'',t==='phubi'?'=RC[-2]*2':'=RC[-2]',fm(12)]);
      }
      if(g.rows.length>1)merges.push({r1:g.rows[0],c1:2,r2:g.rows[g.rows.length-1],c2:2});
    }
    cells.push([tong,1,'TỔNG']);
    cells.push([tong,3,'','=SUM(C13:C21)']);cells.push([tong,5,'','=SUM(E13:E21)']);
    cells.push([tong,10,'','=SUM($J$13:$J$21)']);cells.push([tong,12,'','=SUM(L13:L21)+1']);
    return {name,id:1000+si,cells,merges};
  });
  sheets.push({name:'Thao tác điện thoại',id:2000,cells:[[1,1,'THÊM / XÓA HÀNG ĐỒNG BỘ'],[6,2,false]],merges:[]});
  return {sheets};
}

module.exports={fixture,NAMES};
