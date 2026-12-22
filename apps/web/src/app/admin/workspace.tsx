"use client";

import { FormEvent, ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { AdminNavigation } from "./admin-navigation";
import { formatPaise } from "@/lib/money";

const api = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
const pageSize = 25;

type User = { permissions: string[] };
type PageResult<T> = { data: T[]; page: number; limit: number; total?: number; totalPages?: number };
type Invoice = {
  id: string; number: string; status: string; totalPaise: string; paidPaise: string; issuedAt: string;
  customer: { name: string; phone: string } | null;
};
type InvoiceDetail = Invoice & {
  subtotalPaise: string; discountPaise: string; taxablePaise: string|null; taxPaise: string;
  placeOfSupplyStateCode: string|null; financialYear: string|null;
  lines: {
    id: string; description: string; hsnCode: string|null; quantityMilli: string; lineTotalPaise: string;
    taxablePaise: string|null; taxPaise: string|null; taxBreakup: unknown; calculation: unknown;
  }[];
  payments: { id: string; amountPaise: string; direction: string; method: string; reference: string|null; receivedAt: string }[];
};
type Order = {
  id: string; number: string; status: string; paymentStatus: string; fulfilment: string;
  totalPaise: string; createdAt: string; customer: { name: string; phone: string };
};
type Payment = {
  id: string; amountPaise: string; method: string; direction: string; reference: string | null; externalReference: string|null; receivedAt: string;
  invoice: { number: string; totalPaise: string; paidPaise: string };
  actor: { name: string; email: string };
};
type ReturnRecord = {
  id: string; reference: string; status: string; reason: string; amountPaise: string; createdAt: string;
  invoice: { number: string; customer: { name: string; phone: string } | null };
  creditNote: { number: string; amountPaise: string; issuedAt: string } | null;
};
type AuditEntry = {
  id: string; action: string; entity: string; entityId: string | null; reason: string | null;
  createdAt: string; actor: { name: string; email: string } | null;
};
type NotificationEntry = {
  id: string; kind: string; reference: string | null; status: string; errorCode: string | null;
  attempts: number; createdAt: string;
};
type Role = {
  key: string; name: string;
  permissions: { permission: { key: string } }[];
};
type PosItem = {
  id: string; sku: string; name: string; metal: string; purity: string; netWeight: string;
  hsnCode: string|null; taxCategory: string; pricesTaxInclusive: boolean;
};
type Preview = {
  currency: string;
  supply: "INTRA_STATE"|"INTER_STATE";
  placeOfSupplyStateCode: string;
  taxRuleVersion: number|string;
  lines: {
    item: { id: string; sku: string; name: string; metal: string; purity: string; netWeightGrams: string };
    quantity: string; rateSnapshot: { ratePaisePerGram: string; source: string; effectiveAt: string }|null;
    components: { metalPaise: string; makingPaise: string; stonePaise: string; totalPaise: string };
    hsnCode: string|null; taxCategory: string; pricesTaxInclusive: boolean; lineDiscountPaise: string;
    taxablePaise: string; taxPaise: string; totalPaise: string;
    taxBreakup: { name: string; rateBasisPoints: string; amountPaise: string }[];
  }[];
  subtotalPaise: string;
  discountPaise: string;
  taxablePaise: string;
  taxPaise: string;
  totalPaise: string;
  productionReady: boolean;
  warning: string|null;
};
type CustomerOption = { id: string; name: string; phone: string; stateCode: string|null; gstin: string|null; type: string };
type SettingsResult = {
  store: { key: string; value: unknown; isPublic: boolean; updatedAt: string }[];
  taxRules: { version: number; approved: boolean; approvedAt: string | null; createdAt: string }[];
  approvedTaxSettingsExist: boolean;
  notice: string;
};
type GstSettings = {
  current: {
    version: number; approved: boolean; approvedAt: string|null;
    config: { business: Record<string,unknown>; rules: TaxRule[] };
  };
  versions: { version: number; approved: boolean; approvedAt: string|null; createdAt: string; config: unknown }[];
  approvalRequired: boolean;
  environment: string;
};
type TaxRule = {
  code: string; category: string; hsnCode: string|null; effectiveFrom: string; effectiveTo: string|null;
  cgstBasisPoints: string; bgstBasisPoints: string; igstBasisPoints: string; pricesTaxInclusive: boolean;
};
type ReportData = {
  summary?: Record<string, unknown>;
  data?: Record<string, unknown>[];
  outOfStockItems?: number;
  total?: number;
  invoiceCount?: number;
  paymentCount?: number;
  collectedPaise?: string;
  duePaise?: string;
  taxablePaise?: string | null;
  taxPaise?: string;
  taxComponentsPaise?: { cgst: string; bgst: string; igst: string };
  customerBreakdown?: {
    b2b: { invoiceCount: number; taxablePaise: string; taxPaise: string };
    b2c: { invoiceCount: number; taxablePaise: string; taxPaise: string };
  };
  creditNotes?: { count: number; amountPaise: string; taxPaise: string };
  approvedRules?: { version: number; approvedAt: string | null } | null;
};

const pageInfo: Record<string, { title: string; eyebrow: string; permission: string }> = {
  pos: { title: "POS billing", eyebrow: "Counter billing", permission: "invoice.create" },
  invoices: { title: "Invoices", eyebrow: "Immutable financial records", permission: "invoice.read" },
  "online-orders": { title: "Online orders", eyebrow: "Order fulfilment", permission: "order.read" },
  payments: { title: "Payments", eyebrow: "Recorded invoice collections", permission: "payment.record" },
  returns: { title: "Returns", eyebrow: "Returns and credit notes", permission: "invoice.read" },
  reports: { title: "Reports", eyebrow: "Read-only business reporting", permission: "report.sales.read" },
  notifications: { title: "Notifications", eyebrow: "Delivery and retry status", permission: "audit.read" },
  roles: { title: "Roles", eyebrow: "Role permission matrix", permission: "user.manage" },
  settings: { title: "Settings", eyebrow: "Shop and billing configuration", permission: "settings.manage" },
  "audit-logs": { title: "Audit log", eyebrow: "Administrative activity", permission: "audit.read" },
};

async function responseError(response: Response, fallback: string) {
  try {
    const body = await response.json() as { message?: string };
    return body.message || fallback;
  } catch {
    return fallback;
  }
}

async function postAdminJson(path:string,body:unknown) {
  const csrf=await fetch(`${api}/auth/csrf`,{credentials:"include"});
  if(!csrf.ok)throw new Error("Could not prepare the secure billing request.");
  const {csrfToken}=await csrf.json() as {csrfToken:string};
  const response=await fetch(`${api}${path}`,{
    method:"POST",credentials:"include",
    headers:{"content-type":"application/json","x-csrf-token":csrfToken},
    body:JSON.stringify(body),
  });
  if(!response.ok)throw new Error(await responseError(response,"Billing request failed."));
  return response.json();
}

function useAccess(permission: string) {
  const [user, setUser] = useState<User|null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${api}/auth/me`, { credentials: "include", signal: controller.signal });
        if (response.status === 401) {
          setUser(null);
          return;
        }
        if (!response.ok) throw new Error("Could not verify the current session.");
        setUser(await response.json() as User);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not verify the current session.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  return { user, loading, error, authorized: Boolean(user?.permissions.includes(permission)) };
}

function useResource<T>(url: string, enabled: boolean) {
  const [data, setData] = useState<T|null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch(`${api}${url}`, { credentials: "include", signal: controller.signal });
        if (!response.ok) throw new Error(await responseError(response, "Could not load this section."));
        setData(await response.json() as T);
      } catch (reason) {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load this section.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [url, enabled, version]);

  return { data, loading, error, reload: () => setVersion((value) => value + 1) };
}

function PageFrame({ active, children }: { active: string; children: ReactNode }) {
  return (
    <main className="admin-shell">
      <AdminNavigation active={active}/>
      <section className="admin-main">{children}</section>
    </main>
  );
}

function PageHeader({ title, eyebrow }: { title: string; eyebrow: string }) {
  return <div className="admin-top"><div><small>{eyebrow}</small><h1>{title}</h1></div><Link className="secondary-btn" href="/admin">Dashboard</Link></div>;
}

function LoadingError({ loading, error, empty }: { loading: boolean; error: string; empty?: string }) {
  return <>{loading&&<p role="status">Loading…</p>}{error&&<p role="alert">{error}</p>}{empty&&<p>{empty}</p>}</>;
}

function Table<T>({ columns, rows, empty }: {
  columns: { label: string; render: (row: T) => ReactNode }[];
  rows: T[];
  empty: string;
}) {
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead><tr>{columns.map((column) => <th key={column.label}>{column.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((row, index) => <tr key={index}>{columns.map((column) => <td key={column.label}>{column.render(row)}</td>)}</tr>)}
        </tbody>
      </table>
      {rows.length === 0&&<p>{empty}</p>}
    </div>
  );
}

function Pager({ page, hasNext, onPrevious, onNext, loading }: {
  page: number; hasNext: boolean; onPrevious: () => void; onNext: () => void; loading: boolean;
}) {
  return <div className="admin-pager"><button className="secondary-btn" disabled={page<=1||loading} onClick={onPrevious}>Previous</button><span>Page {page}</span><button className="secondary-btn" disabled={!hasNext||loading} onClick={onNext}>Next</button></div>;
}

export function AdminWorkspace({ section }: { section: string }) {
  const info = pageInfo[section];
  const access = useAccess(info?.permission ?? "not-a-permission");
  if (!info) return <PageFrame active=""><h1>Page not found</h1><p>This admin section is not available.</p></PageFrame>;
  if (access.loading) return <PageFrame active={`/admin/${section}`}><p role="status">Checking access…</p></PageFrame>;
  if (!access.user) return <PageFrame active={`/admin/${section}`}><h1>Sign in required</h1><p>{access.error || "Sign in to access the admin workspace."}</p><Link className="primary-btn" href="/login">Sign in</Link></PageFrame>;
  if (!access.authorized) return <PageFrame active={`/admin/${section}`}><h1>Permission required</h1><p>Your account does not have permission to access {info.title.toLowerCase()}.</p></PageFrame>;

  let content: ReactNode;
  switch (section) {
    case "pos": content = <PosWorkspace/>; break;
    case "invoices": content = <InvoicesWorkspace/>; break;
    case "online-orders": content = <OrdersWorkspace canFulfil={access.user.permissions.includes("order.fulfil")}/>; break;
    case "payments": content = <PaymentsWorkspace canRefund={access.user.permissions.includes("payment.refund")}/>; break;
    case "returns": content = <ReturnsWorkspace canCreate={access.user.permissions.includes("invoice.return")}/>; break;
    case "reports": content = <ReportsWorkspace canReadTax={access.user.permissions.includes("report.tax.read")}/>; break;
    case "notifications": content = <NotificationsWorkspace/>; break;
    case "roles": content = <RolesWorkspace/>; break;
    case "settings": content = <SettingsWorkspace/>; break;
    case "audit-logs": content = <AuditWorkspace/>; break;
    default: content = <p>Unsupported admin section.</p>;
  }

  return <PageFrame active={`/admin/${section}`}><PageHeader title={info.title} eyebrow={info.eyebrow}/>{content}</PageFrame>;
}

function InvoicesWorkspace() {
  const [page, setPage] = useState(1);
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [selectedInvoiceId,setSelectedInvoiceId]=useState("");
  const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  if (query) params.set("q", query);
  const resource = useResource<PageResult<Invoice>>(`/invoices?${params}`, true);
  const detail = useResource<InvoiceDetail>(selectedInvoiceId?`/invoices/${selectedInvoiceId}`:"/invoices/invalid",Boolean(selectedInvoiceId));
  const result = resource.data;
  return (
    <>
      <div className="admin-panel">
        <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(queryInput.trim()); }}>
          <label>Search invoice number<input className="filter" value={queryInput} onChange={(event) => setQueryInput(event.target.value)} maxLength={100}/></label>
          <button className="secondary-btn" type="submit">Search</button>
        </form>
        <LoadingError loading={resource.loading} error={resource.error}/>
        <Table rows={result?.data ?? []} empty="No invoices have been issued." columns={[
          { label: "Invoice", render: (row) => row.number },
          { label: "Customer", render: (row) => row.customer?.name ?? "Walk-in" },
          { label: "Date", render: (row) => new Date(row.issuedAt).toLocaleDateString("en-IN") },
          { label: "Status", render: (row) => row.status },
          { label: "Total", render: (row) => formatPaise(row.totalPaise) },
          { label: "Paid", render: (row) => formatPaise(row.paidPaise) },
          { label: "Actions", render: (row) => <div style={{display:"flex",gap:6}}>
            <button type="button" className="secondary-btn" onClick={()=>setSelectedInvoiceId(row.id)}>Details</button>
            <button type="button" className="secondary-btn" onClick={()=>window.open(`${api}/invoices/${row.id}/print`,"_blank","noopener,noreferrer")}>Print / Save PDF</button>
          </div> },
        ]}/>
        {result&&<Pager page={page} hasNext={page<(result.totalPages??page)} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
      </div>
      {selectedInvoiceId&&<div role="presentation" onClick={()=>setSelectedInvoiceId("")} style={{position:"fixed",inset:0,zIndex:20,background:"rgba(0,0,0,.4)",display:"grid",placeItems:"center",padding:20}}>
        <section role="dialog" aria-modal="true" aria-labelledby="invoice-detail-title" className="admin-panel" onClick={(event)=>event.stopPropagation()} style={{width:"min(1000px,100%)",maxHeight:"90vh",overflow:"auto"}}>
          <div className="admin-top"><div><small>Immutable issued record</small><h2 id="invoice-detail-title">{detail.data?.number??"Invoice details"}</h2></div><button className="secondary-btn" onClick={()=>setSelectedInvoiceId("")}>Close</button></div>
          <LoadingError loading={detail.loading} error={detail.error}/>
          {detail.data&&<>
            <p>Place of supply: {detail.data.placeOfSupplyStateCode??"—"} · FY {detail.data.financialYear??"—"}</p>
            <Table rows={detail.data.lines} empty="No invoice lines." columns={[
              {label:"Description",render:(row)=>row.description},
              {label:"HSN/SAC",render:(row)=>row.hsnCode??"Not configured"},
              {label:"Quantity",render:(row)=>(BigInt(row.quantityMilli)/1000n).toString()},
              {label:"Taxable",render:(row)=>formatPaise(row.taxablePaise??row.lineTotalPaise)},
              {label:"GST",render:(row)=>formatPaise(row.taxPaise??"0")},
            ]}/>
            <p>Subtotal {formatPaise(detail.data.subtotalPaise)} · Discount {formatPaise(detail.data.discountPaise)} · Taxable {formatPaise(detail.data.taxablePaise??"0")} · GST {formatPaise(detail.data.taxPaise)} · Total {formatPaise(detail.data.totalPaise)} · Paid {formatPaise(detail.data.paidPaise)}</p>
            <h3>Payment history</h3>
            <Table rows={detail.data.payments} empty="No payments recorded." columns={[
              {label:"Type",render:(row)=>row.direction},{label:"Method",render:(row)=>row.method},
              {label:"Reference",render:(row)=>row.reference??"—"},{label:"Amount",render:(row)=>formatPaise(row.amountPaise)},
              {label:"Date",render:(row)=>new Date(row.receivedAt).toLocaleString("en-IN")},
            ]}/>
          </>}
        </section>
      </div>}
    </>
  );
}

function nextOrderStatus(order: Order) {
  if (order.status === "PAID") return "PREPARING";
  if (order.status === "PREPARING") return "READY";
  if (order.status === "READY") return order.fulfilment === "PICKUP" ? "COLLECTED" : "DISPATCHED";
  if (order.status === "DISPATCHED") return "DELIVERED";
  return "";
}

function OrdersWorkspace({ canFulfil }: { canFulfil: boolean }) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Order|null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  if (query) params.set("q", query);
  const resource = useResource<PageResult<Order>>(`/admin/orders?${params}`, true);

  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true); setActionError(""); setNotice("");
    try {
      const csrf = await fetch(`${api}/auth/csrf`, { credentials: "include" });
      if (!csrf.ok) throw new Error("Could not prepare the secure order update.");
      const { csrfToken } = await csrf.json() as { csrfToken: string };
      const status = nextOrderStatus(selected);
      const response = await fetch(`${api}/admin/orders/${selected.id}/status`, {
        method: "PATCH", credentials: "include",
        headers: { "content-type": "application/json", "x-csrf-token": csrfToken },
        body: JSON.stringify({ status, reason: reason.trim() }),
      });
      if (!response.ok) throw new Error(await responseError(response, "Order update failed."));
      setNotice(`Order ${selected.number} moved to ${status}.`);
      setSelected(null); setReason(""); resource.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Order update failed.");
    } finally { setSaving(false); }
  }

  return (
    <div className="admin-panel">
      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(filter.trim()); }}>
        <label>Search order number<input className="filter" value={filter} onChange={(event) => setFilter(event.target.value)} maxLength={100}/></label>
        <button className="secondary-btn" type="submit">Search</button>
      </form>
      {notice&&<p role="status">{notice}</p>}{actionError&&<p role="alert">{actionError}</p>}
      <LoadingError loading={resource.loading} error={resource.error}/>
      <Table rows={resource.data?.data ?? []} empty="No online orders found." columns={[
        { label: "Order", render: (row) => row.number },
        { label: "Customer", render: (row) => `${row.customer.name} · ${row.customer.phone}` },
        { label: "Payment", render: (row) => row.paymentStatus },
        { label: "Fulfilment", render: (row) => row.fulfilment },
        { label: "Status", render: (row) => row.status },
        { label: "Total", render: (row) => formatPaise(row.totalPaise) },
        { label: "Action", render: (row) => canFulfil&&nextOrderStatus(row)
          ? <button className="secondary-btn" onClick={() => { setSelected(row); setReason(""); setActionError(""); }} type="button">Advance</button>
          : "—" },
      ]}/>
      {resource.data&&<Pager page={page} hasNext={page<(resource.data.totalPages??page)} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
      {selected&&<form className="admin-action-form" onSubmit={(event) => void advance(event)}>
        <h2>Advance {selected.number} to {nextOrderStatus(selected)}</h2>
        <label>Reason (required)<input className="filter" value={reason} onChange={(event) => setReason(event.target.value)} required minLength={5} maxLength={300}/></label>
        <button className="primary-btn" disabled={saving||reason.trim().length<5}>{saving?"Saving…":"Confirm status change"}</button>
        <button className="secondary-btn" type="button" onClick={() => setSelected(null)}>Cancel</button>
      </form>}
    </div>
  );
}

function PaymentsWorkspace({canRefund}:{canRefund:boolean}) {
  const [page, setPage] = useState(1);
  const [invoiceId,setInvoiceId]=useState("");
  const [payments,setPayments]=useState([{method:"CASH",amount:"",reference:""}]);
  const [reason,setReason]=useState("");
  const [refundAmount,setRefundAmount]=useState("");
  const [refundReason,setRefundReason]=useState("");
  const [refundReference,setRefundReference]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  const resource = useResource<PageResult<Payment>>(`/payments?${params}`, true);
  const invoices = useResource<PageResult<Invoice>>("/invoices?limit=100",true);
  const selectedInvoice=invoices.data?.data.find((invoice)=>invoice.id===invoiceId);

  async function recordPayments(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      const entries=payments.filter((payment)=>payment.amount.trim()).map((payment)=>({
        method:payment.method,amountPaise:rupeesToPaise(payment.amount),
        reference:payment.reference.trim()||undefined,
      }));
      if(!invoiceId||!entries.length)throw new Error("Select an invoice and enter at least one payment.");
      const result=await postAdminJson(`/invoices/${invoiceId}/payments`,{payments:entries,reason:reason.trim()}) as {outstandingPaise:string};
      setNotice(`Payment recorded. Outstanding balance: ${formatPaise(result.outstandingPaise)}.`);
      setPayments([{method:"CASH",amount:"",reference:""}]);setReason("");
      resource.reload();invoices.reload();
    }catch(cause){setError(cause instanceof Error?cause.message:"Payment could not be recorded.");}
    finally{setSaving(false);}
  }

  async function issueRefund(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      if(!invoiceId)throw new Error("Select an invoice to refund.");
      const result=await postAdminJson(`/invoices/${invoiceId}/refunds`,{
        amountPaise:rupeesToPaise(refundAmount),method:"BANK_TRANSFER",
        reference:refundReference.trim()||undefined,reason:refundReason.trim(),
      }) as {outstandingPaise:string};
      setNotice(`Refund recorded. Remaining balance: ${formatPaise(result.outstandingPaise)}.`);
      setRefundAmount("");setRefundReason("");setRefundReference("");
      resource.reload();invoices.reload();
    }catch(cause){setError(cause instanceof Error?cause.message:"Refund could not be recorded.");}
    finally{setSaving(false);}
  }

  return <div className="admin-panel">
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <h2>Record invoice payment</h2>
    <form className="form-grid" onSubmit={(event)=>void recordPayments(event)}>
      <label>Invoice<select className="filter" value={invoiceId} onChange={(event)=>setInvoiceId(event.target.value)} required><option value="">Select invoice</option>{invoices.data?.data.filter((invoice)=>BigInt(invoice.totalPaise)>BigInt(invoice.paidPaise)).map((invoice)=><option key={invoice.id} value={invoice.id}>{invoice.number} · due {formatPaise((BigInt(invoice.totalPaise)-BigInt(invoice.paidPaise)).toString())}</option>)}</select></label>
      <label>Reason<input className="filter" value={reason} onChange={(event)=>setReason(event.target.value)} minLength={3} maxLength={250} required/></label>
      {payments.map((payment,index)=><div className="form-grid" key={index} style={{gridColumn:"1/-1"}}>
        <label>Method<select className="filter" value={payment.method} onChange={(event)=>setPayments((current)=>current.map((entry,i)=>i===index?{...entry,method:event.target.value}:entry))}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="DEBIT_CARD">Debit card</option><option value="CREDIT_CARD">Credit card</option><option value="BANK_TRANSFER">Bank transfer</option><option value="OTHER">Other</option></select></label>
        <label>Amount (INR)<input className="filter" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={payment.amount} onChange={(event)=>setPayments((current)=>current.map((entry,i)=>i===index?{...entry,amount:event.target.value}:entry))} required/></label>
        <label>Reference<input className="filter" maxLength={100} value={payment.reference} onChange={(event)=>setPayments((current)=>current.map((entry,i)=>i===index?{...entry,reference:event.target.value}:entry))}/></label>
        <button type="button" className="secondary-btn" disabled={payments.length===1} onClick={()=>setPayments((current)=>current.filter((_,i)=>i!==index))}>Remove</button>
      </div>)}
      <button type="button" className="secondary-btn" disabled={payments.length>=9} onClick={()=>setPayments((current)=>[...current,{method:"UPI",amount:"",reference:""}])}>Add split method</button>
      <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Record payment"}</button>
    </form>
    {selectedInvoice&&<p>Selected balance: {formatPaise((BigInt(selectedInvoice.totalPaise)-BigInt(selectedInvoice.paidPaise)).toString())}</p>}
    {canRefund&&<form className="form-grid" onSubmit={(event)=>void issueRefund(event)} style={{marginTop:28,borderTop:"1px solid #ddd",paddingTop:20}}>
      <h2 style={{gridColumn:"1/-1"}}>Record manual refund</h2>
      <label>Refund amount (INR)<input className="filter" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={refundAmount} onChange={(event)=>setRefundAmount(event.target.value)} required/></label>
      <label>External refund reference<input className="filter" maxLength={100} value={refundReference} onChange={(event)=>setRefundReference(event.target.value)}/></label>
      <label>Reason<input className="filter" value={refundReason} onChange={(event)=>setRefundReason(event.target.value)} minLength={3} maxLength={250} required/></label>
      <button className="secondary-btn" disabled={saving||!invoiceId}>{saving?"Saving…":"Record refund"}</button>
    </form>}
    <h2 style={{marginTop:32}}>Payment history</h2>
    <LoadingError loading={resource.loading} error={resource.error}/>
    <Table rows={resource.data?.data ?? []} empty="No invoice payments recorded." columns={[
      { label: "Received", render: (row) => new Date(row.receivedAt).toLocaleString("en-IN") },
      { label: "Invoice", render: (row) => row.invoice.number },
      { label: "Direction", render: (row) => row.direction },
      { label: "Method", render: (row) => row.method },
      { label: "Amount", render: (row) => formatPaise(row.amountPaise) },
      { label: "Reference", render: (row) => row.reference ?? row.externalReference ?? "—" },
      { label: "Recorded by", render: (row) => row.actor.name },
    ]}/>
    {resource.data&&<Pager page={page} hasNext={resource.data.data.length===pageSize} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
  </div>;
}

function ReturnsWorkspace({canCreate}:{canCreate:boolean}) {
  const [page, setPage] = useState(1);
  const [invoiceId,setInvoiceId]=useState("");
  const [quantities,setQuantities]=useState<Record<string,string>>({});
  const [reason,setReason]=useState("");
  const [refundAmount,setRefundAmount]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const resource = useResource<PageResult<ReturnRecord>>(`/returns?page=${page}&limit=${pageSize}`, true);
  const invoices=useResource<PageResult<Invoice>>("/invoices?limit=100",canCreate);
  const selectedInvoice=useResource<InvoiceDetail>(invoiceId?`/invoices/${invoiceId}`:"/invoices/invalid",Boolean(invoiceId)&&canCreate);
  const returnableLines=(selectedInvoice.data?.lines??[]).map((line)=>({
    ...line,
    maxReturnQuantity:(BigInt(line.quantityMilli)/1000n).toString(),
  }));

  async function createReturn(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      const lines=Object.entries(quantities).filter(([,quantity])=>Number(quantity)>0).map(([invoiceLineId,quantity])=>({invoiceLineId,quantity}));
      if(!invoiceId||!lines.length)throw new Error("Select an invoice and at least one return quantity.");
      const result=await postAdminJson("/returns",{
        invoiceId,lines,reason:reason.trim(),
        ...(refundAmount?{refundPaise:rupeesToPaise(refundAmount),refundMethod:"BANK_TRANSFER"}:{}),
      }) as {reference:string;amountPaise:string;creditNote:{number:string}|null};
      setNotice(`Return ${result.reference} created. Credit note ${result.creditNote?.number??"issued"} for ${formatPaise(result.amountPaise)}.`);
      setInvoiceId("");setQuantities({});setReason("");setRefundAmount("");resource.reload();
    }catch(cause){setError(cause instanceof Error?cause.message:"Return could not be recorded.");}
    finally{setSaving(false);}
  }

  return <div className="admin-panel">
    {canCreate&&<form className="form-grid" onSubmit={(event)=>void createReturn(event)} style={{marginBottom:24}}>
      <h2 style={{gridColumn:"1/-1"}}>Create return and credit note</h2>
      <label>Issued invoice<select className="filter" value={invoiceId} onChange={(event)=>{setInvoiceId(event.target.value);setQuantities({});}} required><option value="">Select invoice</option>{invoices.data?.data.map((invoice)=><option key={invoice.id} value={invoice.id}>{invoice.number} · {invoice.customer?.name??"Walk-in"}</option>)}</select></label>
      <label>Reason<input className="filter" value={reason} onChange={(event)=>setReason(event.target.value)} minLength={3} maxLength={250} required/></label>
      {selectedInvoice.loading&&<p role="status">Loading invoice lines…</p>}
      {selectedInvoice.error&&<p role="alert">{selectedInvoice.error}</p>}
      {returnableLines.map((line)=><label key={line.id}>{line.description} · HSN {line.hsnCode??"—"}<input className="filter" type="number" min="0" max={line.maxReturnQuantity} step="1" value={quantities[line.id]??"0"} onChange={(event)=>setQuantities((current)=>({...current,[line.id]:event.target.value}))}/></label>)}
      <label>Cash refund amount (INR, optional)<input className="filter" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={refundAmount} onChange={(event)=>setRefundAmount(event.target.value)}/></label>
      <button className="primary-btn" disabled={saving||selectedInvoice.loading||!selectedInvoice.data}>{saving?"Saving…":"Create return / credit note"}</button>
    </form>}
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    <LoadingError loading={resource.loading} error={resource.error}/>
    <Table rows={resource.data?.data ?? []} empty="No returns or credit notes recorded." columns={[
      { label: "Reference", render: (row) => row.reference },
      { label: "Invoice", render: (row) => row.invoice.number },
      { label: "Customer", render: (row) => row.invoice.customer?.name ?? "Walk-in" },
      { label: "Reason", render: (row) => row.reason },
      { label: "Status", render: (row) => row.status },
      { label: "Amount", render: (row) => formatPaise(row.amountPaise) },
      { label: "Credit note", render: (row) => row.creditNote?.number ?? "—" },
    ]}/>
    {resource.data&&<Pager page={page} hasNext={resource.data.data.length===pageSize} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
    <p className="admin-notice">Issued invoices remain unchanged. Returns create linked credit notes; any cash refund is separately recorded in the payment ledger.</p>
  </div>;
}

type ReportKind = "sales"|"collections"|"dues"|"stock"|"tax-summary";

function ReportsWorkspace({ canReadTax }: { canReadTax: boolean }) {
  const [kind, setKind] = useState<ReportKind>("sales");
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState(() => new Date(Date.now()-30*24*60*60*1000).toISOString().slice(0,10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0,10));
  const params = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  if (kind !== "dues" && kind !== "stock") {
    params.set("from", new Date(`${from}T00:00:00.000Z`).toISOString());
    params.set("to", new Date(`${to}T23:59:59.999Z`).toISOString());
  }
  const resource = useResource<ReportData>(`/reports/${kind}?${params}`, true);
  const summary = resource.data?.summary ?? {};
  const rows = resource.data?.data ?? [];
  return <div className="admin-panel">
    <div className="report-tabs" role="group" aria-label="Report type">
      {(["sales","collections","dues","stock",...(canReadTax?["tax-summary"]:[])] as ReportKind[]).map((value) =>
        <button type="button" className={kind===value?"secondary-btn active":"secondary-btn"} key={value} onClick={() => { setKind(value); setPage(1); }}>
          {value.replace("-", " ")}
        </button>)}
    </div>
    {kind!=="dues"&&kind!=="stock"&&<form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); resource.reload(); }}>
      <label>From<input className="filter" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required/></label>
      <label>To<input className="filter" type="date" value={to} onChange={(event) => setTo(event.target.value)} required/></label>
      <button className="secondary-btn" type="submit">Apply dates</button>
    </form>}
    <LoadingError loading={resource.loading} error={resource.error}/>
    {resource.data&&<>
      <div className="stats">
        {Object.entries(summary).map(([key,value])=><div className="stat" key={key}><small>{key.replace(/([A-Z])/g," $1")}</small><strong>{key.toLowerCase().includes("paise")?formatPaise(String(value)):String(value)}</strong></div>)}
        {resource.data.duePaise!==undefined&&<div className="stat"><small>Outstanding dues</small><strong>{formatPaise(resource.data.duePaise)}</strong></div>}
        {resource.data.collectedPaise!==undefined&&<div className="stat"><small>Collections</small><strong>{formatPaise(resource.data.collectedPaise)}</strong></div>}
        {resource.data.taxPaise!==undefined&&<div className="stat"><small>Tax recorded</small><strong>{formatPaise(resource.data.taxPaise)}</strong></div>}
      </div>
      {kind==="tax-summary"&&resource.data.taxComponentsPaise&&<div className="stats">
        {Object.entries(resource.data.taxComponentsPaise).map(([key,value])=><div className="stat" key={key}><small>{key.toUpperCase()}</small><strong>{formatPaise(value)}</strong></div>)}
      </div>}
      {kind==="tax-summary"&&resource.data.customerBreakdown&&<div className="stats">
        {Object.entries(resource.data.customerBreakdown).map(([key,value])=><div className="stat" key={key}>
          <small>{key.toUpperCase()} invoices · {value.invoiceCount}</small>
          <strong>Taxable {formatPaise(value.taxablePaise)} · GST {formatPaise(value.taxPaise)}</strong>
        </div>)}
        {resource.data.creditNotes&&<div className="stat">
          <small>Credit notes · {resource.data.creditNotes.count}</small>
          <strong>Tax {formatPaise(resource.data.creditNotes.taxPaise)}</strong>
        </div>}
      </div>}
      {rows.length>0&&<Table<Record<string,unknown>> rows={rows} empty="No report rows." columns={Object.keys(rows[0]??{}).filter((key)=>key!=="id").slice(0,7).map((key)=>({
        label:key.replace(/([A-Z])/g," $1"),
        render:(row)=>formatCell(row[key]),
      }))}/>}
      {rows.length>0&&<button className="secondary-btn" type="button" onClick={()=>downloadCsv(`${kind}-report.csv`,rows)}>Export current page (CSV)</button>}
    </>}
    {resource.data&&<Pager page={page} hasNext={rows.length===pageSize} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
  </div>;
}

function downloadCsv(filename: string, rows: Record<string,unknown>[]) {
  const headers = Object.keys(rows[0]??{}).filter((key)=>key!=="id");
  const encode = (value: unknown) => {
    const text = value===null||value===undefined
      ? ""
      : typeof value==="object"
        ? JSON.stringify(value)
        : String(value);
    const leading = text.replace(/^[\t\r\n ]+/, "");
    const safe = /^[=+\-@]/.test(leading) && !/^-?\d+(?:\.\d+)?$/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g,'""')}"`;
  };
  const csv = [headers, ...rows.map((row)=>headers.map((header)=>row[header]))]
    .map((line)=>line.map(encode).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string" && /^\d+$/.test(value) && value.length>9) return formatPaise(value);
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function NotificationsWorkspace() {
  const resource = useResource<{data:NotificationEntry[];outbox:{status:string;_count:{_all:number}}[]}>("/notifications?limit=50", true);
  return <div className="admin-panel">
    <p>Notification retry queue: {resource.data?.outbox.map((entry)=>`${entry.status}: ${entry._count._all}`).join(" · ") || "No queue records"}</p>
    <LoadingError loading={resource.loading} error={resource.error}/>
    <Table rows={resource.data?.data ?? []} empty="No notification attempts recorded." columns={[
      { label: "Created", render: (row) => new Date(row.createdAt).toLocaleString("en-IN") },
      { label: "Type", render: (row) => row.kind },
      { label: "Reference", render: (row) => row.reference ?? "—" },
      { label: "Status", render: (row) => row.status },
      { label: "Attempts", render: (row) => row.attempts },
      { label: "Error", render: (row) => row.errorCode ?? "—" },
    ]}/>
  </div>;
}

function RolesWorkspace() {
  const resource = useResource<Role[]>("/roles", true);
  return <div className="admin-panel">
    <LoadingError loading={resource.loading} error={resource.error}/>
    <Table rows={resource.data ?? []} empty="No roles are configured." columns={[
      { label: "Role", render: (row) => row.name },
      { label: "Key", render: (row) => row.key },
      { label: "Permissions", render: (row) => row.permissions.map((entry)=>entry.permission.key).join(", ") },
    ]}/>
    <p className="admin-notice">Role definitions are seeded and read-only in this release; permission changes need a reviewed owner workflow.</p>
  </div>;
}

function SettingsWorkspace() {
  const resource = useResource<SettingsResult>("/settings", true);
  return <div className="admin-panel">
    <LoadingError loading={resource.loading} error={resource.error}/>
    {resource.data&&<>
      <h2>Store settings</h2>
      <Table rows={resource.data.store} empty="No store settings have been saved." columns={[
        { label: "Setting", render: (row) => row.key },
        { label: "Value", render: (row) => formatCell(row.value) },
        { label: "Public", render: (row) => row.isPublic?"Yes":"No" },
        { label: "Updated", render: (row) => new Date(row.updatedAt).toLocaleString("en-IN") },
      ]}/>
      <h2>Tax and invoice rules</h2>
      <Table rows={resource.data.taxRules} empty="No tax rules have been configured." columns={[
        { label: "Version", render: (row) => row.version },
        { label: "Approved", render: (row) => row.approved?"Yes":"No" },
        { label: "Approved at", render: (row) => row.approvedAt?new Date(row.approvedAt).toLocaleString("en-IN"):"—" },
      ]}/>
      <p className="admin-notice">{resource.data.notice}</p>
    </>}
    <GstConfigurationWorkspace/>
  </div>;
}

function GstConfigurationWorkspace() {
  const resource=useResource<GstSettings>("/settings/gst",true);
  const [reason,setReason]=useState("");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  async function saveRules(rules:TaxRule[]) {
    setSaving(true);setError("");setNotice("");
    try {
      const result=await postAdminJson("/settings/gst",{rules}) as {version:number};
      setNotice(`GST rule version ${result.version} saved.`);
      resource.reload();
    }catch(cause){setError(cause instanceof Error?cause.message:"GST rules could not be saved.");}
    finally{setSaving(false);}
  }

  async function approveCurrentRules() {
    const version=resource.data?.current.version;
    if(!version||!reason.trim())return;
    setSaving(true);setError("");setNotice("");
    try {
      await postAdminJson(`/settings/gst/${version}/approve`,{reason:reason.trim()});
      setNotice(`GST rule version ${version} approved.`);setReason("");resource.reload();
    }catch(cause){setError(cause instanceof Error?cause.message:"GST rules could not be approved.");}
    finally{setSaving(false);}
  }

  return <section style={{marginTop:30}}>
    <h2>GST &amp; tax configuration</h2>
    <LoadingError loading={resource.loading} error={resource.error}/>
    {resource.data&&<>
      <p>Environment: {resource.data.environment} · Current rule version: {resource.data.current.version||"environment defaults"} · {resource.data.current.approved?"Approved":"Not approved"}</p>
      <p>Business profile: {formatCell(resource.data.current.config.business)}</p>
      <GstRulesEditor
        key={resource.data.current.version}
        initialRules={resource.data.current.config.rules??[]}
        onSave={saveRules}
        saving={saving}
      />
      {resource.data.approvalRequired&&<div className="form-grid" style={{marginTop:20}}>
        <label>Approval reason<input className="filter" value={reason} onChange={(event)=>setReason(event.target.value)} minLength={3} maxLength={250}/></label>
        <button type="button" className="secondary-btn" disabled={saving||resource.data.current.approved||reason.trim().length<3} onClick={()=>void approveCurrentRules()}>Approve current version</button>
      </div>}
      {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
      <p className="admin-notice">{resource.data.approvalRequired?"Production billing requires an approved rule version and exact HSN/SAC match.":"Development versions are active immediately; category defaults must be assigned only to qualifying products."}</p>
    </>}
  </section>;
}

function GstRulesEditor({
  initialRules,
  onSave,
  saving,
}: {
  initialRules: TaxRule[];
  onSave: (rules: TaxRule[]) => void;
  saving: boolean;
}) {
  const [rules,setRules]=useState<TaxRule[]>(initialRules);
  const [rateInputs,setRateInputs]=useState(()=>initialRules.map((rule)=>({
    cgst:basisPointsToPercent(rule.cgstBasisPoints),
    bgst:basisPointsToPercent(rule.bgstBasisPoints),
    igst:basisPointsToPercent(rule.igstBasisPoints),
  })));

  function changeRule(index:number,field:keyof TaxRule,value:string|boolean) {
    setRules((current)=>current.map((rule,i)=>i===index?{...rule,[field]:value}:rule));
  }

  function changeRate(index:number,field:"cgst"|"bgst"|"igst",value:string) {
    setRateInputs((current)=>current.map((entry,i)=>i===index?{...entry,[field]:value}:entry));
  }

  function submitRules(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave(rules.map((rule,index)=>({
      ...rule,
      hsnCode:rule.hsnCode||null,
      effectiveFrom:new Date(rule.effectiveFrom).toISOString(),
      effectiveTo:rule.effectiveTo?new Date(rule.effectiveTo).toISOString():null,
      cgstBasisPoints:rupeesToPaise(rateInputs[index]?.cgst??"0"),
      bgstBasisPoints:rupeesToPaise(rateInputs[index]?.bgst??"0"),
      igstBasisPoints:rupeesToPaise(rateInputs[index]?.igst??"0"),
    })));
  }

  return <form onSubmit={submitRules}>
    {rules.map((rule,index)=><div className="form-grid" key={`${rule.code}-${index}`} style={{borderTop:"1px solid #ddd",padding:"16px 0"}}>
      <label>Rule code<input className="filter" value={rule.code} onChange={(event)=>changeRule(index,"code",event.target.value.toUpperCase())} pattern="[A-Z0-9_-]{2,40}" required/></label>
      <label>Product/service category<input className="filter" value={rule.category} onChange={(event)=>changeRule(index,"category",event.target.value.toUpperCase())} pattern="[A-Z0-9_-]{2,40}" required/></label>
      <label>HSN/SAC (blank = category fallback)<input className="filter" value={rule.hsnCode??""} onChange={(event)=>changeRule(index,"hsnCode",event.target.value)} pattern="[0-9]{4,8}"/></label>
      <label>Effective from<input className="filter" type="date" value={rule.effectiveFrom.slice(0,10)} onChange={(event)=>changeRule(index,"effectiveFrom",`${event.target.value}T00:00:00.000Z`)} required/></label>
      <label>Effective to (optional)<input className="filter" type="date" value={rule.effectiveTo?.slice(0,10)??""} onChange={(event)=>changeRule(index,"effectiveTo",event.target.value?`${event.target.value}T23:59:59.999Z`:"")}/></label>
      <label>CGST %<input className="filter" inputMode="decimal" value={rateInputs[index]?.cgst??""} onChange={(event)=>changeRate(index,"cgst",event.target.value)} required/></label>
      <label>BGST %<input className="filter" inputMode="decimal" value={rateInputs[index]?.bgst??""} onChange={(event)=>changeRate(index,"bgst",event.target.value)} required/></label>
      <label>IGST %<input className="filter" inputMode="decimal" value={rateInputs[index]?.igst??""} onChange={(event)=>changeRate(index,"igst",event.target.value)} required/></label>
      <label className="check-label"><input type="checkbox" checked={rule.pricesTaxInclusive} onChange={(event)=>changeRule(index,"pricesTaxInclusive",event.target.checked)}/> Price includes GST</label>
      <button type="button" className="secondary-btn" disabled={rules.length===1} onClick={()=>{setRules((current)=>current.filter((_,i)=>i!==index));setRateInputs((current)=>current.filter((_,i)=>i!==index));}}>Remove rule</button>
    </div>)}
    <div style={{display:"flex",gap:10,marginTop:16}}>
      <button type="button" className="secondary-btn" onClick={()=>{
        setRules((current)=>[...current,{
          code:`RULE_${current.length+1}`,category:"QUALIFYING_JEWELLERY",hsnCode:null,
          effectiveFrom:new Date().toISOString(),effectiveTo:null,cgstBasisPoints:"150",
          bgstBasisPoints:"150",igstBasisPoints:"300",pricesTaxInclusive:false,
        }]);
        setRateInputs((current)=>[...current,{cgst:"1.5",bgst:"1.5",igst:"3"}]);
      }}>Add tax rule</button>
      <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Save new rule version"}</button>
    </div>
  </form>;
}

function basisPointsToPercent(value:string) {
  const number=BigInt(value);
  const whole=number/100n;
  const fraction=(number%100n).toString().padStart(2,"0").replace(/0+$/,"");
  return fraction?`${whole}.${fraction}`:whole.toString();
}

function AuditWorkspace() {
  const [page, setPage] = useState(1);
  const resource = useResource<PageResult<AuditEntry>>(`/audit-logs?page=${page}&limit=${pageSize}`, true);
  return <div className="admin-panel">
    <LoadingError loading={resource.loading} error={resource.error}/>
    <Table rows={resource.data?.data ?? []} empty="No audit events recorded." columns={[
      { label: "Time", render: (row) => new Date(row.createdAt).toLocaleString("en-IN") },
      { label: "Actor", render: (row) => row.actor?.email ?? "System" },
      { label: "Action", render: (row) => row.action },
      { label: "Entity", render: (row) => `${row.entity}${row.entityId?` · ${row.entityId}`:""}` },
      { label: "Reason", render: (row) => row.reason ?? "—" },
    ]}/>
    {resource.data&&<Pager page={page} hasNext={resource.data.data.length===pageSize} onPrevious={() => setPage((value) => value-1)} onNext={() => setPage((value) => value+1)} loading={resource.loading}/>}
  </div>;
}

function PosWorkspace() {
  const [quantities, setQuantities] = useState<Record<string,string>>({});
  const [preview, setPreview] = useState<Preview|null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [placeOfSupplyStateCode, setPlaceOfSupplyStateCode] = useState("10");
  const [discount, setDiscount] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [estimate, setEstimate] = useState<{id:string;number:string}|null>(null);
  const [issuedInvoice, setIssuedInvoice] = useState<{id:string;number:string;outstandingPaise:string}|null>(null);
  const resource = useResource<PageResult<PosItem>>("/items?limit=100", true);
  const customerResource = useResource<PageResult<CustomerOption>>("/customers?limit=100", true);
  const [showCustomerForm, setShowCustomerForm] = useState(false);

  function getInput() {
    const items = Object.entries(quantities)
      .filter(([,quantity]) => Number(quantity)>0)
      .map(([itemId,quantity]) => ({ itemId, quantity }));
    if (items.length===0) throw new Error("Add at least one item to the bill.");
    return {
      currency:"INR",
      items,
      customerId:customerId||undefined,
      placeOfSupplyStateCode,
      discountPaise:discount?rupeesToPaise(discount):undefined,
    };
  }

  async function postJson(path:string, body:unknown) {
    return postAdminJson(path,body);
  }

  async function buildPreview(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setPreview(null); setEstimate(null); setIssuedInvoice(null);
    try {
      setPreview(await postJson("/invoices/preview",getInput()) as Preview);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Estimate could not be calculated.");
    } finally { setSaving(false); }
  }

  async function saveDraftEstimate() {
    setSaving(true);setError("");setIssuedInvoice(null);
    try {
      const saved=await postJson("/invoices/estimates",getInput()) as {id:string;number:string};
      setEstimate(saved);
    }catch(reason){setError(reason instanceof Error?reason.message:"Estimate could not be saved.");}
    finally{setSaving(false);}
  }

  async function issueInvoice() {
    setSaving(true);setError("");setIssuedInvoice(null);
    try {
      const input=getInput();
      const paymentPaise=paymentAmount?rupeesToPaise(paymentAmount):"0";
      const body={
        ...input,
        ...(estimate?{estimateId:estimate.id}:{}),
        ...(BigInt(paymentPaise)>0n?{payments:[{amountPaise:paymentPaise,method:paymentMethod}]}:{}),
      };
      const result=await postJson("/invoices",body) as {id:string;number:string;outstandingPaise:string};
      setIssuedInvoice(result);setEstimate(null);resource.reload();
    }catch(reason){setError(reason instanceof Error?reason.message:"Invoice could not be issued.");}
    finally{setSaving(false);}
  }

  async function createCustomer(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setSaving(true);setError("");
    const form=new FormData(event.currentTarget);
    const email=String(form.get("email")).trim();
    try {
      const created=await postJson("/customers",{
        name:String(form.get("name")).trim(),
        phone:String(form.get("phone")).trim(),
        email:email||undefined,
        stateCode:String(form.get("stateCode"))||undefined,
        gstin:String(form.get("gstin")).trim().toUpperCase()||undefined,
        type:String(form.get("type")),
      }) as {id:string};
      setCustomerId(created.id);setShowCustomerForm(false);customerResource.reload();
    }catch(reason){setError(reason instanceof Error?reason.message:"Customer could not be created.");}
    finally{setSaving(false);}
  }

  return <>
    <div className="admin-panel">
      <div className="form-grid">
        <label>Customer<select className="filter" value={customerId} onChange={(event)=>{setCustomerId(event.target.value);setEstimate(null);}}><option value="">Walk-in customer</option>{customerResource.data?.data.map((customer)=><option value={customer.id} key={customer.id}>{customer.name} · {customer.phone} · {customer.type}</option>)}</select></label>
        <label>Place of supply / delivery state<select className="filter" value={placeOfSupplyStateCode} onChange={(event)=>{setPlaceOfSupplyStateCode(event.target.value);setEstimate(null);}}>{indianStates.map(([code,name])=><option value={code} key={code}>{name} ({code})</option>)}</select></label>
        <label>Invoice discount (INR)<input className="filter" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={discount} onChange={(event)=>{setDiscount(event.target.value);setEstimate(null);}}/></label>
        <label>Initial payment (INR)<input className="filter" inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={paymentAmount} onChange={(event)=>setPaymentAmount(event.target.value)}/></label>
        <label>Payment method<select className="filter" value={paymentMethod} onChange={(event)=>setPaymentMethod(event.target.value)}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="DEBIT_CARD">Debit card</option><option value="CREDIT_CARD">Credit card</option><option value="BANK_TRANSFER">Bank transfer</option><option value="OTHER">Other</option></select></label>
        <button type="button" className="secondary-btn" onClick={()=>setShowCustomerForm((visible)=>!visible)}>{showCustomerForm?"Cancel":"Add customer"}</button>
      </div>
      {showCustomerForm&&<form className="form-grid" onSubmit={(event)=>void createCustomer(event)} style={{marginTop:16}}>
        <label>Name<input className="filter" name="name" required minLength={2}/></label>
        <label>Phone<input className="filter" name="phone" type="tel" required pattern="\+?[1-9][0-9]{7,14}"/></label>
        <label>Email<input className="filter" name="email" type="email"/></label>
        <label>Type<select className="filter" name="type"><option value="B2C">B2C</option><option value="B2B">B2B</option></select></label>
        <label>State<select className="filter" name="stateCode" defaultValue="10">{indianStates.map(([code,name])=><option value={code} key={code}>{name}</option>)}</select></label>
        <label>GSTIN (required for B2B)<input className="filter" name="gstin" maxLength={15}/></label>
        <button className="primary-btn" disabled={saving}>{saving?"Saving…":"Save customer"}</button>
      </form>}
      <LoadingError loading={resource.loading} error={resource.error}/>
      {customerResource.error&&<p role="alert">{customerResource.error}</p>}
      <Table rows={resource.data?.data ?? []} empty="No active catalogue items available." columns={[
        { label: "SKU", render: (row) => row.sku },
        { label: "Item", render: (row) => row.name },
        { label: "Metal / purity", render: (row) => `${row.metal} ${row.purity}` },
        { label: "Net weight", render: (row) => `${row.netWeight} g` },
        { label: "HSN / Tax category", render: (row) => `${row.hsnCode??"Not configured"} · ${row.taxCategory}` },
        { label: "Quantity", render: (row) => <input aria-label={`Quantity for ${row.name}`} className="filter quantity-input" type="number" min="0" max="999" step="1" value={quantities[row.id]??"0"} onChange={(event)=>{setQuantities((current)=>({...current,[row.id]:event.target.value}));setEstimate(null);}}/> },
      ]}/>
      <form onSubmit={(event)=>void buildPreview(event)} style={{marginTop:16}}><button className="primary-btn" disabled={saving||resource.loading}>{saving?"Calculating…":"Calculate GST preview"}</button></form>
      {error&&<p role="alert">{error}</p>}
    </div>
    {preview&&<div className="admin-panel" style={{marginTop:20}}>
      <h2>Bill calculation · {preview.supply==="INTRA_STATE"?"CGST + BGST":"IGST"}</h2>
      <Table rows={preview.lines} empty="No items." columns={[
        { label: "Item", render: (row) => `${row.item.name} × ${row.quantity}` },
        { label: "Rate / g", render: (row) => row.rateSnapshot?formatPaise(row.rateSnapshot.ratePaisePerGram):"Fixed unit price" },
        { label: "Metal", render: (row) => formatPaise(row.components.metalPaise) },
        { label: "Making", render: (row) => formatPaise(row.components.makingPaise) },
        { label: "Stone", render: (row) => formatPaise(row.components.stonePaise) },
        { label: "Taxable", render: (row) => formatPaise(row.taxablePaise) },
        { label: "GST", render: (row) => row.taxBreakup.map((tax)=>`${tax.name} ${formatPaise(tax.amountPaise)}`).join(" · ") },
        { label: "Line total", render: (row) => formatPaise(row.totalPaise) },
      ]}/>
      <p><strong>Subtotal:</strong> {formatPaise(preview.subtotalPaise)} · <strong>Discount:</strong> {formatPaise(preview.discountPaise)} · <strong>Taxable:</strong> {formatPaise(preview.taxablePaise)} · <strong>GST:</strong> {formatPaise(preview.taxPaise)} · <strong>Total:</strong> {formatPaise(preview.totalPaise)}</p>
      <p role="status">{preview.warning}</p>
      {estimate&&<p role="status">Saved estimate {estimate.number}.</p>}
      <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
        <button type="button" className="secondary-btn" disabled={saving} onClick={()=>void saveDraftEstimate()}>{saving?"Saving…":"Save draft estimate"}</button>
        <button type="button" className="primary-btn" disabled={saving} onClick={()=>void issueInvoice()}>{saving?"Issuing…":"Issue final invoice"}</button>
      </div>
      {issuedInvoice&&<div role="status" className="admin-notice" style={{marginTop:16}}>
        Invoice {issuedInvoice.number} issued. Outstanding: {formatPaise(issuedInvoice.outstandingPaise)}.
        <button type="button" className="secondary-btn" style={{marginLeft:12}} onClick={()=>window.open(`${api}/invoices/${issuedInvoice.id}/print`,"_blank","noopener,noreferrer")}>Print / Save PDF</button>
      </div>}
    </div>}
  </>;
}

function rupeesToPaise(value:string) {
  const match=/^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(value);
  if(!match)throw new Error("Enter a valid INR amount with up to two decimal places.");
  return (BigInt(match[1])*100n+BigInt((match[2]??"").padEnd(2,"0")||"0")).toString();
}

const indianStates=[
  ["01","Jammu and Kashmir"],["02","Himachal Pradesh"],["03","Punjab"],["04","Chandigarh"],["05","Uttarakhand"],
  ["06","Haryana"],["07","Delhi"],["08","Rajasthan"],["09","Uttar Pradesh"],["10","Bihar"],["11","Sikkim"],
  ["12","Arunachal Pradesh"],["13","Nagaland"],["14","Manipur"],["15","Mizoram"],["16","Tripura"],
  ["17","Meghalaya"],["18","Assam"],["19","West Bengal"],["20","Jharkhand"],["21","Odisha"],["22","Chhattisgarh"],
  ["23","Madhya Pradesh"],["24","Gujarat"],["25","Daman and Diu"],["26","Dadra and Nagar Haveli"],
  ["27","Maharashtra"],["28","Andhra Pradesh"],["29","Karnataka"],["30","Goa"],["31","Lakshadweep"],
  ["32","Kerala"],["33","Tamil Nadu"],["34","Puducherry"],["35","Andaman and Nicobar Islands"],
  ["36","Telangana"],["37","Andhra Pradesh"],["38","Ladakh"],
] as const;
