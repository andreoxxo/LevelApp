import { Pressable, Text, View } from 'react-native';

type Option<T extends string> = { value: T; label: string; hint?: string };

/** Selector de una opción entre pocas (sexo, nivel). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row gap-2" accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            className={`min-h-11 flex-1 items-center justify-center rounded-chip border px-3 py-3 ${
              selected ? 'border-primate-yellow bg-primate-yellow' : 'border-primate-border bg-primate-raised'
            }`}
          >
            <Text className={`font-sans font-bold tracking-wider ${selected ? 'text-primate-on-yellow' : 'text-primate-secondary'}`}>{option.label}</Text>
            {option.hint ? (
              <Text className={`font-sans text-xs ${selected ? 'text-primate-on-yellow' : 'text-primate-secondary'}`}>{option.hint}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
