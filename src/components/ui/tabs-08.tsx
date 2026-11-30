import { GridIcon, LayoutListIcon, RowsIcon } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface Tabs08Props {
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}

export function Tabs08({ value, onValueChange, className }: Tabs08Props = {}) {
  if (value !== undefined && onValueChange) {
    return (
      <Tabs value={value} onValueChange={onValueChange} className={className}>
        <TabsList className="bg-white/80 border border-forest-100 rounded-xl p-1 h-9">
          <TabsTrigger
            value="grid"
            aria-label="Grid view"
            className="rounded-lg px-2.5 py-1 text-gray-500 data-[state=active]:bg-forest-600 data-[state=active]:text-white data-[state=active]:shadow-xs"
          >
            <GridIcon className="w-4 h-4" />
          </TabsTrigger>
          <TabsTrigger
            value="list"
            aria-label="List view"
            className="rounded-lg px-2.5 py-1 text-gray-500 data-[state=active]:bg-forest-600 data-[state=active]:text-white data-[state=active]:shadow-xs"
          >
            <LayoutListIcon className="w-4 h-4" />
          </TabsTrigger>
          <TabsTrigger
            value="rows"
            aria-label="Rows view"
            className="rounded-lg px-2.5 py-1 text-gray-500 data-[state=active]:bg-forest-600 data-[state=active]:text-white data-[state=active]:shadow-xs"
          >
            <RowsIcon className="w-4 h-4" />
          </TabsTrigger>
        </TabsList>
      </Tabs>
    );
  }

  return (
    <Tabs defaultValue="grid" className={className || "w-full max-w-xs"}>
      <TabsList>
        <TabsTrigger value="grid" aria-label="Grid view">
          <GridIcon />
        </TabsTrigger>
        <TabsTrigger value="list" aria-label="List view">
          <LayoutListIcon />
        </TabsTrigger>
        <TabsTrigger value="rows" aria-label="Rows view">
          <RowsIcon />
        </TabsTrigger>
      </TabsList>
      <TabsContent value="grid" className="w-full pt-4">
        <div className="grid w-full grid-cols-3 gap-2">
          <div className="bg-muted/80 aspect-square rounded-md border" />
          <div className="bg-muted/80 aspect-square rounded-md border" />
          <div className="bg-muted/80 aspect-square rounded-md border" />
          <div className="bg-muted/80 aspect-square rounded-md border" />
          <div className="bg-muted/80 aspect-square rounded-md border" />
          <div className="bg-muted/80 aspect-square rounded-md border" />
        </div>
      </TabsContent>
      <TabsContent value="list" className="w-full pt-4">
        <ul className="w-full space-y-2">
          <li className="flex w-full items-center gap-2">
            <div className="bg-muted/80 size-8 shrink-0 rounded-md border" />
            <div className="bg-muted/50 h-2 flex-1 rounded-full" />
          </li>
          <li className="flex w-full items-center gap-2">
            <div className="bg-muted/80 size-8 shrink-0 rounded-md border" />
            <div className="bg-muted/50 h-2 flex-1 rounded-full" />
          </li>
          <li className="flex w-full items-center gap-2">
            <div className="bg-muted/80 size-8 shrink-0 rounded-md border" />
            <div className="bg-muted/50 h-2 flex-1 rounded-full" />
          </li>
          <li className="flex w-full items-center gap-2">
            <div className="bg-muted/80 size-8 shrink-0 rounded-md border" />
            <div className="bg-muted/50 h-2 flex-1 rounded-full" />
          </li>
        </ul>
      </TabsContent>
      <TabsContent value="rows" className="w-full pt-4">
        <ul className="w-full space-y-2">
          <li className="bg-muted/50 flex h-14 w-full items-center gap-2 rounded-md border px-2 py-2">
            <div className="bg-muted/80 size-6 shrink-0 rounded border" />
            <div className="bg-muted/80 h-2 flex-1 rounded-full" />
          </li>
          <li className="bg-muted/50 flex h-10 w-full items-center gap-2 rounded-md border px-2 py-2">
            <div className="bg-muted/80 size-6 shrink-0 rounded border" />
            <div className="bg-muted/80 h-2 flex-1 rounded-full" />
          </li>
          <li className="bg-muted/50 flex h-12 w-full items-center gap-2 rounded-md border px-2 py-2">
            <div className="bg-muted/80 size-6 shrink-0 rounded border" />
            <div className="bg-muted/80 h-2 flex-1 rounded-full" />
          </li>
          <li className="bg-muted/50 flex h-9 w-full items-center gap-2 rounded-md border px-2 py-2">
            <div className="bg-muted/80 size-6 shrink-0 rounded border" />
            <div className="bg-muted/80 h-2 flex-1 rounded-full" />
          </li>
        </ul>
      </TabsContent>
    </Tabs>
  );
}

export default Tabs08;
