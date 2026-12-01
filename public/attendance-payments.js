import {schoolFoc} from './session-model.js';
export const TRAINING_FEE_CENTS=500;
export function attendanceDate(session){return new Date(session.clockIn-session.clockInOffset*60000).toISOString().slice(0,10);}
// Balances are derived from committed payments, never from record-entry order.
// Previous manual credit applications remain audit history, not additional money.
export function trainingWallet(records,payments,applications=[],students=[]){
 const visits=Object.entries(records||{}).flatMap(([studentId,r])=>Object.entries(r.sessions||{}).filter(([,s])=>!s.attendanceDeleted).map(([sessionId,s])=>{
  const feeCents=s.feeCents??TRAINING_FEE_CENTS,free=s.foc||schoolFoc(students.find(x=>x.id===studentId)?.school);
  return {...s,studentId,sessionId,date:attendanceDate(s),feeCents,paidCents:0,creditUsedCents:0,dueCents:free?0:feeCents,waivedCents:free?feeCents:0,foc:!!free,allocations:[]};
 })).sort((a,b)=>a.clockIn-b.clockIn||a.sessionId.localeCompare(b.sessionId));
 const sources=payments.filter(p=>p.category!=='insurance'&&p.status!=='void'&&p.status!=='refunded').map(p=>({...p,availableCents:Math.max(0,p.amountCents||0),allocations:[]})).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.createdAt||'').localeCompare(String(b.createdAt||''))||String(a.id||'').localeCompare(String(b.id||'')));
 for(const p of sources)for(const v of visits){
  if(v.studentId!==p.studentId||!v.dueCents||!p.availableCents)continue;
  const amountCents=Math.min(p.availableCents,v.dueCents);
  p.availableCents-=amountCents;v.paidCents+=amountCents;v.dueCents-=amountCents;
  if(p.date<v.date)v.creditUsedCents+=amountCents;
  v.allocations.push({paymentId:p.id,paymentMonth:p.month,date:p.date,amountCents,method:p.method,receivedByName:p.receivedByName});
  p.allocations.push({sessionId:v.sessionId,date:v.date,amountCents});
 }
 return {visits,paymentAllocations:sources,sources:sources.filter(p=>p.availableCents>0),credits:Object.fromEntries([...new Set(sources.map(p=>p.studentId))].map(id=>[id,sources.filter(p=>p.studentId===id).reduce((n,p)=>n+p.availableCents,0)]))};
}
export function attendanceBalances(records,payments,applications=[],students=[]){return trainingWallet(records,payments,applications,students).visits;}
