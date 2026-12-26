import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

/**
 * One row of tabs at every width: when they don't fit, the row scrolls sideways instead of wrapping or widening the page,
 * and the selected tab is brought into view. Pages don't need their own layout classes. Show a count with `TabsCount`.
 */
const TabsList = React.forwardRef(({ className, ...props }, forwardedRef) => {
  const listRef = React.useRef(null)
  const shownTab = React.useRef(null)
  React.useImperativeHandle(forwardedRef, () => listRef.current)

  // Only when the selection changes, so a re-render doesn't undo the user's own scrolling.
  React.useEffect(() => {
    const list = listRef.current
    const active = list?.querySelector('[role=tab][data-state=active]')
    if (!active || active === shownTab.current) return
    shownTab.current = active
    const { left, right } = active.getBoundingClientRect()
    const bounds = list.getBoundingClientRect()
    if (left < bounds.left) list.scrollLeft -= bounds.left - left
    else if (right > bounds.right) list.scrollLeft += right - bounds.right
  })

  return (
    <TabsPrimitive.List
      ref={listRef}
      className={cn(
        "flex min-h-9 w-fit max-w-full items-center justify-start overflow-x-auto overscroll-x-contain rounded-md border bg-gray-100 p-0.5 text-muted-foreground [scrollbar-width:thin]",
        className
      )}
      {...props} />
  )
})
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-white data-[state=active]:text-foreground data-[state=active]:shadow-sm",
      className
    )}
    {...props} />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

/** Number of records behind a tab, after its label. */
const TabsCount = ({ children }) => (
  <span className="min-w-[1.5rem] rounded-full bg-gray-200 px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-gray-700">
    {children}
  </span>
)

const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className
    )}
    {...props} />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsCount, TabsContent }
