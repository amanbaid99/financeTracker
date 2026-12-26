"use client";
import { LoanInOverall } from "@/components/loan-in-overall";
import { useState,useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/sheet";
import Link from "next/link";
import { manageLoan } from "@/lib/loan-management-actions";
import type { Loan } from "@/lib/loans";
import { LoanPrepay } from "@/components/loan-prepay";
import { LoanEmiLog } from "@/components/loan-emi-log";
import { LoanRepayments } from "@/components/loan-repayments";
import { LoanDetailsForm } from "@/components/loan-details-form";
import type { Repayment } from "@/lib/data";

export function LoanManagement({loan,today,log=[],closed=false,children,buttonLabel}:{loan:Loan;today:string;log?:Repayment[];closed?:boolean;children?:React.ReactNode;/** Text for the small button when there are no children (default Manage loan). */buttonLabel?:string}){
 const [open,setOpen]=useState(false),[action,setAction]=useState<"close"|"delete"|"edit"|null>(null),[error,setError]=useState("");const[pending,start]=useTransition();const router=useRouter();
 const show=()=>{setOpen(true);setAction(null);setError("");};
 return <>{children?<button type="button" className="press flex w-full items-center gap-3 py-3 text-left" onClick={show} aria-label={`Manage ${loan.name}`}>{children}</button>:<Button variant={buttonLabel?"outline":"ghost"} size="sm" className="min-h-10 shrink-0 text-primary" onClick={show} aria-label={buttonLabel?`${buttonLabel} a payment to ${loan.name}`:`Manage ${loan.name}`}>{buttonLabel??"Manage loan"}</Button>}

 {open&&<Sheet title={loan.name} onClose={()=>{if(!pending)setOpen(false);}}><div className="space-y-4">
 {!action?<>{closed&&<p className="text-sm text-muted-foreground">This loan is closed. It is excluded from what you owe and future EMIs.</p>}{!closed&&!!(loan.emi&&loan.emi>0)&&<LoanEmiLog loan={loan} today={today}/>}{!closed&&<LoanPrepay loan={loan} today={today}/>}{!closed&&!(loan.emi&&loan.emi>0)&&<LoanRepayments loan={loan} log={log} today={today}/>}{!closed&&!loan.cardId&&!(loan.emi&&loan.emi>0)&&<LoanInOverall loan={loan}/>}<Link href={`/updates?loan=${encodeURIComponent(loan.id)}`} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border text-sm font-medium">Update loan balance</Link>{!closed&&<><Button variant="outline" className="w-full" onClick={()=>setAction("close")}>Mark closed / foreclosed</Button></>}<Button variant="outline" className="w-full" onClick={()=>setAction("edit")}>Edit details</Button>{loan.goal&&<Link href={`/goals?open=${encodeURIComponent(loan.goal.id)}#goal-${loan.goal.id}`} onClick={()=>setOpen(false)} className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border text-sm font-medium">Edit payoff goal (close it by)</Link>}<Button variant="ghost" className="w-full text-danger" onClick={()=>setAction("delete")}>Delete loan</Button></>:action==="edit"?<LoanDetailsForm loan={loan} onDone={()=>setAction(null)}/>:<>
 <p className="text-sm">{action==="close"?"Confirm that this loan is fully repaid or foreclosed. Its outstanding balance will be set to ₹0. It will leave your active loans and EMI reminders, while its history stays.":"Permanently delete this loan and its recorded EMI payment history? This cannot be undone. Your investments will not be deleted."}</p>
 {loan.goal&&action==="delete"&&<p className="text-sm text-muted-foreground">Its payoff goal is deleted too. Investments linked to it stay.</p>}
 {error&&<p role="alert" className="text-sm text-danger">{error}</p>}
 <Button variant={action==="delete"?"destructive":"default"} className="w-full" disabled={pending} onClick={()=>start(async()=>{setError("");try{const result=await manageLoan({id:loan.id,confirmation:action==="close"?"CLOSE_LOAN":"DELETE_LOAN"});if(!result.ok){setError(result.error);return;}setOpen(false);router.refresh();}catch{setError("Could not update the loan. Try again.");}})}>{pending?"Saving…":action==="close"?"Confirm loan is closed":"Permanently delete loan"}</Button>
 <Button variant="outline" className="w-full" disabled={pending} onClick={()=>{setAction(null);setError("");}}>Cancel</Button>
 </>}
 </div></Sheet>}
 </>;
}
