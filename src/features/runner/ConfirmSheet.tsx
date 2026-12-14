import { Modal, Pressable, Text, View } from 'react-native';

/** Confirmación propia: `Alert` no muestra nada en React Native Web. */
export function ConfirmSheet({
  visible,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View className="flex-1 justify-end bg-black/70">
        <View className="gap-4 rounded-t-sheet border border-primate-border bg-primate-raised px-5 pb-10 pt-6">
          <Text className="font-display text-2xl font-bold text-primate-text">{title}</Text>
          <Text className="font-sans text-base text-primate-secondary">{body}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={onConfirm}
            className={`min-h-14 items-center justify-center rounded-control ${danger ? 'bg-primate-error' : 'bg-primate-yellow'}`}
          >
            <Text className={`font-sans text-lg font-bold ${danger ? 'text-primate-white' : 'text-primate-on-yellow'}`}>{confirmLabel}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onCancel} className="min-h-14 items-center justify-center rounded-control border border-primate-border-strong">
            <Text className="font-sans text-lg font-semibold text-primate-text">Cancelar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
