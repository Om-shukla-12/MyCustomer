import { useCallback, useEffect, useRef } from 'react';
import { Alert, type AlertButton } from 'react-native';

export type ShowToastOptions = {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
};

export type ShowToastFn = (options: ShowToastOptions) => void;

export type ConfirmDeleteWithUndoOptions = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onDelete: () => void | Promise<void>;
  onUndo?: () => void | Promise<void>;
  deletedTitle?: string;
  deletedMessage?: string;
  undoLabel?: string;
  okLabel?: string;
  onError?: (error: Error) => void;
};

function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}

export function useConfirmDeleteWithUndo(showToast?: ShowToastFn) {
  const showToastRef = useRef<ShowToastFn | undefined>(showToast);
  showToastRef.current = showToast;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const confirmDelete = useCallback((options: ConfirmDeleteWithUndoOptions) => {
    const {
      title,
      message,
      confirmLabel,
      cancelLabel,
      onDelete,
      onUndo,
      deletedTitle,
      deletedMessage,
      undoLabel,
      okLabel,
      onError,
    } = options;

    const handleError = (err: unknown, context: string) => {
      const error = toError(err);
      console.warn(`${context} failed:`, error);
      if (onError) {
        onError(error);
      } else {
        Alert.alert(title, error.message);
      }
    };

    const runUndo = () => {
      if (!onUndo) return;
      Promise.resolve(onUndo()).catch((err) => handleError(err, 'Undo delete'));
    };

    const showUndoFeedback = () => {
      if (!deletedMessage && !onUndo) return;

      const toast = showToastRef.current;
      if (toast && deletedMessage) {
        toast({
          message: deletedMessage,
          actionLabel: onUndo ? undoLabel : undefined,
          onAction: onUndo ? runUndo : undefined,
        });
        return;
      }

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (!mountedRef.current) return;

        const buttons: AlertButton[] = [];
        if (onUndo && undoLabel) {
          buttons.push({ text: undoLabel, onPress: runUndo });
        }
        buttons.push({ text: okLabel ?? cancelLabel, style: 'cancel' });

        Alert.alert(deletedTitle ?? title, deletedMessage ?? '', buttons);
      }, 300);
    };

    Alert.alert(title, message, [
      { text: cancelLabel, style: 'cancel' },
      {
        text: confirmLabel,
        style: 'destructive',
        onPress: () => {
          Promise.resolve(onDelete())
            .then(() => {
              if (mountedRef.current) {
                showUndoFeedback();
              }
            })
            .catch((err) => handleError(err, 'Delete'));
        },
      },
    ]);
  }, []);

  return { confirmDelete };
}
