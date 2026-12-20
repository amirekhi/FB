"use client"

import { toast } from "@/components/ui/sonner"
import { Button } from "@/components/ui/button"
import type { Notification } from "@/domains/notifications/types"

const DEMO_SHIPMENT: Pick<
  Notification,
  | "id"
  | "title"
  | "message"
  | "type"
  | "category"
  | "priority"
  | "actionUrl"
  | "metadata"
> = {
  id: "01HXDEMO0000000000000001",
  title: "Booking Confirmed",
  message: "Your shipment is booked and on time.",
  type: "success",
  category: "shipment",
  priority: "medium",
  actionUrl: "/ui/components/toast",
  metadata: {
    brand: "UNITED",
    reference: "UA13A",
    from: "DEL",
    to: "SFO",
    progress: 0.35,
    statusLabel: "On Time",
    secondaryRefLabel: "PNR",
    secondaryRefValue: "EC2QW4",
    badgeLabel: "32K",
    accentColor: "#4ade80",
    // Omit chartSeries → default smooth WAVE path (same as Sileo promise).
    // Sparse series still works; ProgressPathChart Catmull-Rom-resamples it.
  },
}

export function SonnerTypes() {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => toast("Event has been created")}>
        Default
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.success("Event has been created")}
      >
        Success
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.info("Be at the area 10 minutes before the event time")
        }
      >
        Info
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.warning("Event start time cannot be earlier than 8am")
        }
      >
        Warning
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.error("Event has not been created")}
      >
        Error
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          toast.promise<{ name: string }>(
            () =>
              new Promise((resolve) =>
                setTimeout(() => resolve({ name: "Event" }), 2000)
              ),
            {
              loading: "Loading...",
              success: (data) => `${data.name} has been created`,
              error: "Error",
            }
          )
        }}
      >
        Promise
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.success("Changes Saved", {
            engine: "sileo",
            description:
              "Changes saved successfully. Refresh to see the latest data.",
          })
        }
      >
        Sileo success
      </Button>
      <Button
        variant="outline"
        onClick={() =>
          toast.rich(
            {
              brand: "UNITED",
              reference: "UA13A",
              route: {
                from: "DEL",
                to: "SFO",
                progress: 0.35,
              },
              statusLabel: "On Time",
              secondaryRefLabel: "PNR",
              secondaryRefValue: "EC2QW4",
              badge: { label: "32K" },
              accentColor: "#4ade80",
            },
            {
              title: "Booking Confirmed",
              duration: null,
              button: {
                title: "View Details",
                onClick: () => toast.success("Details opened", { engine: "sileo" }),
              },
            }
          )
        }
      >
        Sileo rich + chart
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          toast.promise(
            () =>
              new Promise<{ ok: true }>((resolve) =>
                setTimeout(() => resolve({ ok: true }), 2200)
              ),
            {
              engine: "sileo",
              loading: { title: "Booking Flight" },
              success: {
                title: "Booking Confirmed",
                rich: {
                  brand: "UNITED",
                  reference: "UA13A",
                  route: { from: "DEL", to: "SFO", progress: 0.35 },
                  statusLabel: "On Time",
                  secondaryRefLabel: "PNR",
                  secondaryRefValue: "EC2QW4",
                  badge: { label: "32K" },
                },
                button: {
                  title: "View Details",
                  onClick: () => {},
                },
              },
              error: { title: "Booking Failed" },
            }
          )
        }}
      >
        Sileo promise + chart
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.notification(DEMO_SHIPMENT)}
      >
        From Notification
      </Button>
    </div>
  )
}
