import { ChevronDown } from "lucide-react"

import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { reverseCaseNumber, type CourtCase } from "@/lib/api"
import { CASE_STATUSES, isFinished, PARTY_LABELS, STATUS_LABELS, type CaseStatus, type PartyLabels } from "@/lib/case-status"
import { cn } from "@/lib/utils"

import { AutoScroll } from "./auto-scroll"
import { StatusBadge } from "./status-badge"

interface CaseListProps {
  cases: CourtCase[]
  title?: string
  /** Column headings for the parties; defaults to the standard labels. */
  partyLabels?: PartyLabels
  /** When set, rows become clickable so the clerk can change a case's status. */
  onStatusChange?: (courtCase: CourtCase, status: CaseStatus) => void
  /** Called after each full pass of the scrolling list (or a pause when it fits). */
  onCycle?: () => void
  className?: string
}

/** Arabic count of cases, following the noun's agreement with the number. */
function formatCaseCount(count: number) {
  if (count === 1) return "قضية واحدة"
  if (count === 2) return "قضيتان"
  if (count >= 3 && count <= 10) return `${count} قضايا`
  return `${count} قضية`
}

// Shared column template so the header lines up with the rows. The case number never
// wraps, so its column is at least as wide as the longest number (e.g. 2024/7103/1005).
const COLUMNS =
  "md:grid md:grid-cols-[2.5rem_minmax(10.5rem,1fr)_minmax(0,1.5fr)_minmax(0,1.5fr)_10rem] md:items-center md:gap-6"

export function CaseList({
  cases,
  title = "جدول قضايا اليوم",
  partyLabels = PARTY_LABELS,
  onStatusChange,
  onCycle,
  className,
}: CaseListProps) {
  const isClerk = Boolean(onStatusChange)

  return (
    <Card className={cn("min-h-0 gap-0 overflow-hidden border-0 py-0", className)}>
      <CardHeader className="flex items-center justify-between border-b border-primary-foreground/10 bg-primary py-5 text-primary-foreground">
        <CardTitle className="text-lg sm:text-xl">{title}</CardTitle>
        <span className="text-sm text-primary-foreground/70">{formatCaseCount(cases.length)}</span>
      </CardHeader>

      <div className={cn("hidden bg-primary px-6 py-3 text-sm font-medium text-primary-foreground/85", COLUMNS)}>
        <span>م</span>
        <span>رقم الدعوى</span>
        <span>{partyLabels.plaintiff}</span>
        <span>{partyLabels.defendant}</span>
        <span>الحالة</span>
      </div>

      {/* The clerk needs the list to hold still to click a row. */}
      <AutoScroll className="flex-1" enabled={!isClerk} onCycle={onCycle}>
        <ol className="divide-y divide-border/70">
          {cases.map((courtCase, index) => (
            <CaseRow
              key={courtCase.caseId}
              index={index}
              courtCase={courtCase}
              partyLabels={partyLabels}
              onStatusChange={onStatusChange}
            />
          ))}
        </ol>
      </AutoScroll>
    </Card>
  )
}

interface CaseRowProps {
  index: number
  courtCase: CourtCase
  partyLabels: PartyLabels
  onStatusChange?: (courtCase: CourtCase, status: CaseStatus) => void
}

function CaseRow({ index, courtCase, partyLabels, onStatusChange }: CaseRowProps) {
  const status = courtCase.caseStatus
  const finished = isFinished(status)
  const rowClassName = cn(
    "relative grid w-full grid-cols-[auto_minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-6 py-4 text-start",
    COLUMNS,
    status === "in-progress" ? "bg-row-current" : index % 2 === 1 ? "bg-row-alt" : "bg-card"
  )

  const content = (
    <>
      {status === "in-progress" && <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-gold" />}
      <span className={cn("font-mono text-sm font-semibold text-gold tabular-nums md:text-lg", finished && "opacity-50")}>
        {String(courtCase.rowNumber ?? index + 1).padStart(2, "0")}
      </span>
      <span className={cn("flex flex-col", finished && "opacity-50")}>
        <span dir="ltr" className="self-start font-mono font-semibold tracking-tight md:text-lg">
          {reverseCaseNumber(courtCase.caseNumber)}
        </span>
      </span>
      <span className="flex items-center gap-1.5 md:order-last">
        <StatusBadge status={status} />
        {onStatusChange && <ChevronDown aria-hidden className="size-4 text-muted-foreground" />}
      </span>
      <span className={cn("col-span-3 col-start-2 md:col-span-1 md:col-start-auto md:text-lg", finished && "opacity-50")}>
        <span className="sr-only">{partyLabels.plaintiff}: </span>
        {/* Long lists of names would make the row tall: show two lines, full text on hover. */}
        <span className="line-clamp-2 break-words" title={courtCase.plaintiff}>
          {courtCase.plaintiff}
        </span>
        <span className="font-semibold text-gold md:hidden"> ضد </span>
      </span>
      <span
        className={cn(
          "col-span-3 col-start-2 -mt-1 md:col-span-1 md:col-start-auto md:mt-0 md:text-lg",
          finished && "opacity-50"
        )}
      >
        <span className="sr-only">{partyLabels.defendant}: </span>
        <span className="line-clamp-2 break-words" title={courtCase.defendant}>
          {courtCase.defendant}
        </span>
      </span>
    </>
  )

  if (!onStatusChange) {
    return (
      <li>
        <div className={rowClassName}>{content}</div>
      </li>
    )
  }

  return (
    <li>
      <DropdownMenu dir="rtl" modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`تغيير حالة القضية ${reverseCaseNumber(courtCase.caseNumber)}`}
            className={cn(
              rowClassName,
              "cursor-pointer transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary data-[state=open]:bg-accent"
            )}
          >
            {content}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="text-muted-foreground">
            حالة القضية <span dir="ltr">{reverseCaseNumber(courtCase.caseNumber)}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {/* onSelect fires even for the current status, so choosing تنظر الآن again
              re-sends it and the hall hears the case called again. */}
          <DropdownMenuRadioGroup value={status}>
            {CASE_STATUSES.map((option) => (
              <DropdownMenuRadioItem
                key={option}
                value={option}
                className="text-base"
                onSelect={() => onStatusChange(courtCase, option)}
              >
                {STATUS_LABELS[option]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  )
}
