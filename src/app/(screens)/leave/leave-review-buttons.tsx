"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewLeaveRequest } from "@/lib/actions/leave";
import { useToast } from "@/lib/hooks/use-toast";
import { useRouter } from "next/navigation";

export function LeaveReviewButtons({
  requestId,
  employeeName,
  leaveSummary,
}: {
  requestId: string;
  employeeName?: string;
  leaveSummary?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const toast = useToast();

  function resetDialog() {
    setReason("");
    setError(null);
  }

  async function handleApprove() {
    setLoading(true);
    try {
      await reviewLeaveRequest(requestId, "APPROVED");
      toast.success("Leave approved", employeeName ? `${employeeName}'s request has been approved.` : undefined);
      router.refresh();
    } catch (err) {
      toast.error("Action failed", err instanceof Error ? err.message : "Failed to approve request");
    } finally {
      setLoading(false);
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError("Please enter a rejection reason (at least 3 characters).");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await reviewLeaveRequest(requestId, "REJECTED", trimmed);
      toast.success("Leave rejected", employeeName ? `${employeeName}'s request has been rejected.` : undefined);
      setRejectOpen(false);
      resetDialog();
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to reject request";
      setError(msg);
      toast.error("Action failed", msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={handleApprove}
          disabled={loading}
          className="bg-gradient-to-r from-emerald-500 to-green-600 text-white shadow-sm hover:from-emerald-600 hover:to-green-700"
        >
          {loading && !rejectOpen ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
          )}
          Approve
        </Button>
        <Button
          size="sm"
          onClick={() => {
            resetDialog();
            setRejectOpen(true);
          }}
          disabled={loading}
          className="bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm hover:from-rose-600 hover:to-red-700"
        >
          <XCircle className="mr-1.5 h-3.5 w-3.5" />
          Reject
        </Button>
      </div>

      <Dialog
        open={rejectOpen}
        onOpenChange={(open) => {
          if (loading) return;
          setRejectOpen(open);
          if (!open) resetDialog();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm">
                <XCircle className="h-4 w-4" />
              </div>
              <div>
                <DialogTitle>Reject Leave Request</DialogTitle>
                <DialogDescription>
                  {employeeName
                    ? `Provide a reason for rejecting ${employeeName}'s leave request.`
                    : "Provide a reason for rejecting this leave request."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleRejectSubmit} className="space-y-4">
            {leaveSummary && (
              <div className="glass-subtle rounded-xl border px-3 py-2 text-xs text-muted-foreground">
                {leaveSummary}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor={`reject-reason-${requestId}`} className="text-xs font-medium">
                Rejection Reason <span className="text-rose-500">*</span>
              </Label>
              <Textarea
                id={`reject-reason-${requestId}`}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. Insufficient team coverage during these dates..."
                rows={4}
                maxLength={500}
                required
                autoFocus
                disabled={loading}
              />
              <p className="text-[11px] text-muted-foreground">
                This note will be shared with the employee via email and notification.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300/60 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:text-rose-300">
                {error}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRejectOpen(false)}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={loading}
                className="bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm hover:from-rose-600 hover:to-red-700"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Rejecting...
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5" />
                    Confirm Rejection
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
