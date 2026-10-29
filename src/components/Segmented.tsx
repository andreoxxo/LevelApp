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
            className={`flex-1 items-center rounded-lg border px-3 py-3 ${
              selected ? 'border-lime-400 bg-lime-400/15' : 'border-zinc-700 bg-zinc-900'
            }`}
          >
            <Text className={`font-semibold ${selected ? 'text-lime-300' : 'text-zinc-200'}`}>{option.label}</Text>
            {option.hint ? <Text className="text-xs text-zinc-500">{option.hint}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
