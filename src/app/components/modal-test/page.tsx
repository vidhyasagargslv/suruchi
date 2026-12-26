"use client";
import { InvoiceReportView } from "@/features/tally/analytics/invoice-view";
import { TallyQueryProvider } from "@/features/tally/query-provider";
import { MotionProvider } from "@/components/motion/motion-provider";
import "@/features/tally/suruchi.css";
import {notFound} from 'next/navigation';
export default function Test() {
 if (process.env.NODE_ENV !== 'development') notFound()
 const party="MOCK Customer 7";
 return <MotionProvider><TallyQueryProvider scope="fixture"><div className="suruchi"><main style={{ margin: 12, paddingBlock: 24 }}><InvoiceReportView filters={{period:30,rankBy:"party",bucket:null,page:1}} onFiltersChange={()=>{}} pending={false} report={{entity:'sales_invoice',currency:'INR',from:'2026-11-23',through:'2026-12-22',bucket:null,trend:[],totalInvoices:3,pageSize:20,summary:{gross:'229023',priorGross:'100000',invoices:3,priorInvoices:1,parties:1,latestReceivedAt:null,latestVoucherDate:null},rankingKey:null,rankTotal:'229023',ranking:[{key:'sample',name:party,amount:'229023',count:3,quantity:null,unit:null}],invoices:['149705','32500','46818'].map((gross,i)=>({gross,party,date:'2026-12-16',number:'MOCK-SUR-261222-S00'+i,reference:null,type:'Sales',id:'fixture-'+i}))}} /></main></div></TallyQueryProvider></MotionProvider>
}
