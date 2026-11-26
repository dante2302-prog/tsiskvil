import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

export interface ContractSignature {
  employeeName?: string | null;
  signedAt?: string | null;
  signedByName?: string | null;
}

const ARTICLE_RE = /^\s*(მუხლი\s+\d+|article\s+\d+|\d+\.\s+[^\d])/i;

/** Splits plain contract text into title, paragraphs and article headings. */
export function parseContract(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: { kind: "title" | "heading" | "para"; text: string }[] = [];
  let buf: string[] = [];
  const flush = () => { if (buf.length) { blocks.push({ kind: "para", text: buf.join(" ") }); buf = []; } };
  lines.forEach((raw) => {
    const line = raw.trim();
    if (!line) { flush(); return; }
    if (blocks.length === 0 && buf.length === 0 && line.length < 90) { blocks.push({ kind: "title", text: line }); return; }
    if (ARTICLE_RE.test(line) && line.length < 120) { flush(); blocks.push({ kind: "heading", text: line }); return; }
    buf.push(line);
  });
  flush();
  return blocks;
}

function Paper({ text, signature }: { text: string; signature?: ContractSignature }) {
  const { language } = useLanguage();
  const ka = language === "ka";
  const blocks = parseContract(text);
  const signed = !!signature?.signedAt;
  return (
    <article className="contract-paper mx-auto w-full max-w-[210mm] min-h-[297mm] bg-card text-card-foreground border border-border shadow-xl p-8 md:p-14 font-serif text-[13px] leading-relaxed">
      {blocks.map((b, i) =>
        b.kind === "title" ? <h1 key={i} className="text-center text-lg font-bold uppercase tracking-wide mb-6">{b.text}</h1>
        : b.kind === "heading" ? <h2 key={i} className="font-semibold mt-5 mb-2">{b.text}</h2>
        : <p key={i} className="text-justify mb-3 indent-6">{b.text}</p>
      )}
      <div className="mt-16 grid grid-cols-2 gap-10 break-inside-avoid">
        <div>
          <p className="font-semibold mb-10">{ka ? "დამსაქმებელი" : "Employer"}</p>
          <div className="border-t border-foreground/60 pt-1 text-xs text-muted-foreground">{ka ? "ხელმოწერა / ბეჭედი" : "Signature / Seal"}</div>
        </div>
        <div>
          <p className="font-semibold mb-1">{ka ? "დასაქმებული" : "Employee"}</p>
          <p className="mb-4">{signature?.employeeName || ""}</p>
          {signed ? (
            <div className="inline-block rounded border-2 border-primary px-3 py-1 text-xs text-primary">
              {ka ? "ელექტრონულად ხელმოწერილია" : "Signed electronically"}<br />
              {signature?.signedByName} · {new Date(signature!.signedAt!).toLocaleDateString("ka-GE")}
            </div>
          ) : (
            <div className="border-t border-foreground/60 pt-1 text-xs text-muted-foreground mt-6">{ka ? "ხელმოწერა" : "Signature"}</div>
          )}
        </div>
      </div>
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
