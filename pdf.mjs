function literal(value) {
  return String(value ?? '').replace(/[^\x20-\xff]/g,'-').replace(/[()\\]/g,'\\$&');
}
export function pdf(title, lines) {
  const wrapped=lines.flatMap(line=>String(line).match(/.{1,87}(?:\s|$)|.{1,87}/g)||['']);
  const count=Math.max(1,Math.ceil(wrapped.length/42)), objects=[];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  objects.push(`<< /Type /Pages /Kids [${Array.from({length:count},(_,i)=>4+i*2+' 0 R').join(' ')}] /Count ${count} >>`);
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  for(let i=0;i<count;i++){
    const content=['0.08 0.25 0.20 rg 0 730 595 112 re f','1 1 1 rg BT /F1 12 Tf 44 800 Td (PROINPA TALENTHUB) Tj 0 -34 Td /F1 21 Tf ('+literal(title)+') Tj ET','0.10 0.17 0.14 rg BT /F1 11 Tf 44 705 Td 15 TL',...wrapped.slice(i*42,i*42+42).map(line=>'('+literal(line)+') Tj T*'),'ET','BT /F1 9 Tf 44 36 Td (Datos ficticios | '+new Date().toISOString().slice(0,10)+' | '+(i+1)+' / '+count+') Tj ET'].join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5+i*2} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(content,'latin1')} >>\nstream\n${content}\nendstream`);
  }
  let file='%PDF-1.4\n%âãÏÓ\n';
  const offsets=objects.map((object,i)=>{const offset=file.length; file+=`${i+1} 0 obj\n${object}\nendobj\n`; return offset;});
  const xref=file.length;
  file+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(file,'latin1');
}