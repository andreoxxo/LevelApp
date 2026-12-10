import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';

/** Vista previa pública del WOD (RF-41). Se implementa en M4; aquí solo prueba que la ruta no exige sesión. */
export default function WodPreview() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return (
    <View className="flex-1 items-center justify-center gap-2 bg-primate-bg px-5">
      <Text className="font-display text-xl font-bold text-primate-text">WOD {slug}</Text>
      <Text className="font-sans text-primate-secondary">La vista previa llega en el hito M4.</Text>
    </View>
  );
}
