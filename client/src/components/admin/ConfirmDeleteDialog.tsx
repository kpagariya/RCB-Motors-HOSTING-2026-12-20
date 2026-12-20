import { Loader2 } from "lucide-react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";

/**
 * Shared confirmation for destructive admin actions (replaces window.confirm).
 * Render with `open` tied to a pending target; onConfirm does the delete.
 */
export function ConfirmDeleteDialog({
  open,
  title = "Delete this item?",
  description,
  confirmLabel = "Delete",
  busy = false,
  onClose,
  onConfirm
}: {
  open: boolean;
  title?: string;
  description?: string;
  confirmLabel?: string;
  busy?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            className="bg-red-600 text-white hover:bg-red-700"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? (
              <>
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                Deleting…
              </>
            ) : (
              confirmLabel
            )}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-muted">
        This cannot be undone. The record is removed from the admin panel and, where it was
        live, from the public website.
      </p>
    </Modal>
  );
}
