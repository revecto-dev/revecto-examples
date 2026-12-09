import Image from "next/image";
import { Button } from "@/components/ui/button";

/** The top bar: the Revecto logo and the page name, then Docs and "Get an API key". */
export function Header({ page }: { page: string }) {
  return (
    <header className="border-b bg-background">
      <div className="flex h-14 items-center gap-3 px-4 lg:px-6">
        <div className="flex shrink-0 items-center gap-1.5">
          <Image src="/revecto-logo.svg" alt="" width={22} height={22} unoptimized />
          <span className="text-sm font-semibold">Revecto</span>
        </div>
        <span className="text-lg font-light text-input" aria-hidden="true">
          /
        </span>
        <h1 className="truncate text-sm font-medium text-muted-foreground">{page}</h1>
        <nav className="ms-auto flex items-center gap-1" aria-label="Revecto">
          <Button variant="ghost" size="sm" asChild>
            <a href="https://docs.revecto.dev">Docs</a>
          </Button>
          <Button size="sm" asChild>
            <a href="https://app.revecto.dev">Get an API key</a>
          </Button>
        </nav>
      </div>
    </header>
  );
}
