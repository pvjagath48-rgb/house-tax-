import { OutlineButton, PrimaryButton } from './Button';
import { Modal } from './Modal';

export interface ConfirmationDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  destructive?: boolean;
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  destructive = false,
}: ConfirmationDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <OutlineButton onClick={onClose} disabled={loading}>
            {cancelLabel}
          </OutlineButton>
          <PrimaryButton
            onClick={onConfirm}
            loading={loading}
            className={
              destructive
                ? 'bg-[var(--color-error)] text-white hover:bg-[#ff7070] hover:shadow-none'
                : undefined
            }
          >
            {confirmLabel}
          </PrimaryButton>
        </>
      }
    >
      <p className="type-body-sm text-[var(--color-text-secondary)]">
        Please verify this action before proceeding.
      </p>
    </Modal>
  );
}
