import { Link } from "@tanstack/react-router";
import { BookOpen, Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatReference, type PassageRef } from "@/lib/research-types";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="no-print"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          toast.success("Copied");
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast.error("Copying is not available in this browser");
        }
      }}
    >
      {done ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}

export function OpenPageLink({ passage }: { passage: PassageRef }) {
  return (
    <Button asChild variant="outline" size="sm" className="no-print">
      <Link to="/library/$bookId" params={{ bookId: passage.bookId }} search={{ seq: passage.seq }}>
        <BookOpen />
        Open source page
      </Link>
    </Button>
  );
}

export function ReferenceTable({ passage }: { passage: PassageRef }) {
  const edition = [passage.editor ? `ed. ${passage.editor}` : null, passage.publisher, passage.edition]
    .filter(Boolean)
    .join(" · ");
  const rows: [string, string][] = [
    ["Book", `${passage.bookTitleEn} — ${passage.bookTitleAr}`],
    ["Volume", String(passage.volume)],
    ["Page", String(passage.page)],
    ["Chapter/Section", passage.section ?? "Not marked in this edition"],
    ["Edition/Publisher", edition || "Not recorded"],
  ];
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="font-semibold text-muted-foreground">{k}</dt>
          <dd dir="auto" className="min-w-0 break-words">
            {v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RefLine({ passage }: { passage: PassageRef }) {
  return (
    <Link
      to="/library/$bookId"
      params={{ bookId: passage.bookId }}
      search={{ seq: passage.seq }}
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {passage.bookTitleEn}, vol. {passage.volume}, p. {passage.page}
    </Link>
  );
}

export function MarkedText({ text, marks }: { text: string; marks: [number, number][] }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  marks.forEach(([a, b], i) => {
    if (a < at) return;
    if (a > at) parts.push(text.slice(at, a));
    parts.push(<mark key={i}>{text.slice(a, b)}</mark>);
    at = b;
  });
  parts.push(text.slice(at));
  return <>{parts}</>;
}

export function referenceText(passage: PassageRef): string {
  return formatReference(passage);
}
