import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export interface ContractSignature {
  employeeName?: string | null;
  signedAt?: string | null;
  signedByName?: string | null;
  employerSignedAt?: string | null;
  employerSignedByName?: string | null;
}

const ARTICLE_RE = /^\s*(მუხლი\s+\d+|article\s+\d+|\d+\.\s+[^\d])/i;

type Block = { kind: "title" | "heading" | "para"; text: string } | { kind: "table"; rows: string[][] };

/** Parses pipe-table text (single- or multi-line) into rows, dropping the ":---" separator row. */
export function parseTable(src: string): string[][] {
  const tokens = src.split("|").map((t) => t.trim());
  if (tokens[0] === "") tokens.shift();
  const isSep = (t: string) => /^:?-{3,}:?$/.test(t);
  const n = Math.max(tokens.filter(isSep).length, 1);
  const rows: string[][] = [];
  let i = 0;
  while (i < tokens.length) {
    const row = tokens.slice(i, i + n);
    i += n;
    if (tokens[i] === "") i++;
    if (row.every((c) => c === "")) continue;
    if (row.every(isSep)) continue;
    while (row.length < n) row.push("");
    rows.push(row);
  }
  return rows;
}

/** Splits contract text (plain or markdown) into title, headings, paragraphs and tables. */
export function parseContract(text: string): Block[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: Block[] = [];
  let buf: string[] = [];
  let tbl: string[] = [];
  const flush = () => { if (buf.length) { blocks.push({ kind: "para", text: buf.join(" ") }); buf = []; } };
  const flushT = () => { if (tbl.length) { blocks.push({ kind: "table", rows: parseTable(tbl.join(" ")) }); tbl = []; } };
  lines.forEach((raw) => {
    let line = raw.trim();
    if (line.startsWith("|")) { flush(); tbl.push(line); return; }
    flushT();
    if (!line || /^-{3,}$/.test(line)) { flush(); return; }
    const md = line.match(/^#{1,6}\s+(.*)$/);
    if (md) line = md[1].replace(/^\*\*(.*)\*\*$/, "$1");
    if (blocks.length === 0 && buf.length === 0 && line.length < 90) { blocks.push({ kind: "title", text: line }); return; }
    if ((md || ARTICLE_RE.test(line)) && line.length < 140) { flush(); blocks.push({ kind: "heading", text: line }); return; }
    buf.push(line);
  });
  flush(); flushT();
  return blocks;
}

function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return <>{parts.map((p, i) => p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>)}</>;
}

function SignatureStamp({ at, name, ka }: { at: string; name?: string | null; ka: boolean }) {
  return (
    <div className="inline-block rounded border-2 border-primary px-3 py-1 text-xs text-primary">
      {ka ? "ელექტრონულად ხელმოწერილია" : "Signed electronically"}<br />
      {name} · {new Date(at).toLocaleDateString("ka-GE")}
    </div>
  );
}

function Paper({ text, signature }: { text: string; signature?: ContractSignature }) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const blocks = parseContract(text);
  const hasPartiesTable = blocks.some((b) => b.kind === "table");
  const employeeStamp = signature?.signedAt
    ? <SignatureStamp at={signature.signedAt} name={signature.signedByName} ka={ka} />
    : null;
  const employerStamp = signature?.employerSignedAt
    ? <SignatureStamp at={signature.employerSignedAt} name={signature.employerSignedByName} ka={ka} />
    : null;
  return (
    <article className="contract-paper mx-auto w-full max-w-[210mm] min-h-[297mm] bg-card text-card-foreground border border-border shadow-xl p-8 md:p-14 font-serif text-[13px] leading-relaxed">
      {blocks.map((b, i) =>
        b.kind === "title" ? <h1 key={i} className="text-center text-lg font-bold uppercase tracking-wide mb-6"><Inline text={b.text} /></h1>
        : b.kind === "heading" ? <h2 key={i} className="font-semibold mt-5 mb-2"><Inline text={b.text} /></h2>
        : b.kind === "table" ? (
          <div key={i} className="my-6 grid grid-cols-2 gap-x-10 break-inside-avoid">
            {b.rows[0]?.map((_, col) => (
              <div key={col} className="space-y-1.5">
                {b.rows.map((r, ri) => {
                  const cell = r[col] || "";
                  if (ri === 0) return <p key={ri} className="font-bold uppercase tracking-wide border-b border-foreground/60 pb-1 mb-2"><Inline text={cell.replace(/\*\*/g, "")} /></p>;
                  const sig = cell.match(/^(.*?):\s*_{3,}\s*\/\s*(.*)$/);
                  if (sig) return (
                    <div key={ri} className="pt-8">
                      <div className="border-b border-foreground/60 h-6" />
                      <p className="text-xs text-muted-foreground">{sig[1]} / {sig[2].replace(/[[\]]/g, "")}</p>
                    </div>
                  );
                  return <p key={ri} className={cell.trim() === "ბ.ა." ? "text-xs text-muted-foreground pt-2" : ""}><Inline text={cell.replace(/\[_+\]/g, "________________")} /></p>;
                })}
                {col === 0 && employerStamp && <div className="pt-3">{employerStamp}</div>}
                {col === 1 && employeeStamp && <div className="pt-3">{employeeStamp}</div>}
              </div>
            ))}
          </div>
        )
        : <p key={i} className="text-justify mb-3 indent-6"><Inline text={b.text} /></p>
      )}
      {!hasPartiesTable && (
      <div className="mt-16 grid grid-cols-2 gap-10 break-inside-avoid">
        <div>
          <p className="font-semibold mb-1">{ka ? "დამსაქმებელი" : "Employer"}</p>
          <p className="mb-4">{signature?.employerSignedByName || ""}</p>
          {employerStamp || <div className="border-t border-foreground/60 pt-1 text-xs text-muted-foreground mt-6">{ka ? "ხელმოწერა / ბეჭედი" : "Signature / Seal"}</div>}
        </div>
        <div>
          <p className="font-semibold mb-1">{ka ? "დასაქმებული" : "Employee"}</p>
          <p className="mb-4">{signature?.employeeName || ""}</p>
          {employeeStamp || <div className="border-t border-foreground/60 pt-1 text-xs text-muted-foreground mt-6">{ka ? "ხელმოწერა" : "Signature"}</div>}
        </div>
      </div>
      )}
    </article>
  );
}

export function ContractPaperPreview({ text, signature, showPrint = true }: { text: string; signature?: ContractSignature; showPrint?: boolean }) {
  const { language } = useLanguage();
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    const prevTitle = document.title;
    const name = (signature?.employeeName || "").replace(/[\\/:*?"<>|]+/g, " ").trim();
    if (name) document.title = name;
    const done = () => { document.title = prevTitle; setPrinting(false); };
    window.addEventListener("afterprint", done);
    const t = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(t); document.title = prevTitle; window.removeEventListener("afterprint", done); };
  }, [printing]);
  return (
    <div className="space-y-3">
      {showPrint && (
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="sm" onClick={() => setPrinting(true)}>
            <Printer className="h-4 w-4 mr-2" />{language === "ka" ? "ბეჭდვა / PDF" : "Print / PDF"}
          </Button>
        </div>
      )}
      <div className="bg-muted/40 rounded-md p-3 md:p-6 overflow-x-auto"><Paper text={text} signature={signature} /></div>
      {printing && createPortal(<div className="contract-print-root"><Paper text={text} signature={signature} /></div>, document.body)}
    </div>
  );
}
