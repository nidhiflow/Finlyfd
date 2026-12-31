// Date-only values stay local calendar days; never round-trip through UTC ISO
// timestamps when writing loan/goal fields.
export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function calendarDate(year:number,month:number,day:number) {
  const value=new Date(0);
  value.setFullYear(year,month,day);
  value.setHours(0,0,0,0);
  return value;
}
export const dateKey=(date:Date)=>String(date.getFullYear()).padStart(4,"0")+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
export function parseDateKey(value:string|undefined|null):Date|null {
  if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split("-").map(Number);
  if(year<1)return null;
  const date=calendarDate(year,month-1,day);
  return dateKey(date)===value?date:null;
}
export const dateLabel=(date:Date|null)=>date?date.getDate()+" "+MONTHS[date.getMonth()]+" "+date.getFullYear():"Select date";
export const isAllowedDate=(date:Date,min?:string,max?:string)=>{
  const key=dateKey(date);
  return date.getFullYear()>=1&&date.getFullYear()<=9999&&(!min||key>=min)&&(!max||key<=max);
};
export function calendarCells(year:number,month:number){
  const first=calendarDate(year,month,1).getDay();
  const count=calendarDate(year,month+1,0).getDate();
  return Array.from({length:first+count},(_,i)=>i<first?null:calendarDate(year,month,i-first+1));
}
export function monthAllowed(year:number,month:number,min?:string,max?:string){
  return year>=1&&year<=9999&&(!min||dateKey(calendarDate(year,month+1,0))>=min)&&(!max||dateKey(calendarDate(year,month,1))<=max);
}
export const yearAllowed=(year:number,min?:string,max?:string)=>year>=1&&year<=9999&&(!min||year>=Number(min.slice(0,4)))&&(!max||year<=Number(max.slice(0,4)));
export function initialCalendarDate(value:Date|null,min?:string,max?:string,today=new Date()) {
  if(value&&isAllowedDate(value,min,max))return value;
  if(isAllowedDate(today,min,max))return today;
  return (min&&dateKey(today)<min?parseDateKey(min):parseDateKey(max))??today;
}
