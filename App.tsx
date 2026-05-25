import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Image,
  Text,
  View,
  TextInput,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  Pressable,
  ActivityIndicator,
  ScrollView,
} from 'react-native';

type Pokemon = {
  name: string;
  image: string;
};

type PokemonListItem = {
  name: string;
  url: string;
};

export default function App() {
  const [pokemons, setPokemons] = useState<Pokemon[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalDesc, setModalDesc] = useState('');
  const [loadingDesc, setLoadingDesc] = useState(false);
  const [modalImage, setModalImage] = useState<string | null>(null);
  const [modalStats, setModalStats] = useState<{ name: string; value: number }[]>([]);

  useEffect(() => {
    async function fetchPokemons() {
      const response = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1025');
      const data: { results: PokemonListItem[] } = await response.json();

      const list = data.results.map((item) => {
        const id = item.url.split('/').filter(Boolean).pop();
        return {
          name: item.name,
          image: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`,
        };
      });

      setPokemons(list);
    }

    fetchPokemons();
  }, []);

  const filtered = pokemons.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    let mounted = true;
    async function loadDescription() {
      if (!selected) return;
      setLoadingDesc(true);
      try {
        const res = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${selected}`);
        const data = await res.json();
        const entries = data.flavor_text_entries || [];
        const ptEntry = entries.find((e: any) => e.language?.name === 'pt-BR') || entries.find((e: any) => e.language?.name === 'pt');
        if (ptEntry) {
          const text = ptEntry.flavor_text.replace(/\n|\f/g, ' ');
          if (mounted) setModalDesc(text);
        } else {
          const enEntry = entries.find((e: any) => e.language?.name === 'en') || entries[0];
          const baseText = enEntry ? enEntry.flavor_text.replace(/\n|\f/g, ' ') : 'Descrição não disponível.';
            // Try to translate to Portuguese via public Google Translate endpoint as a fallback
            try {
              const tRes = await fetch(
                `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(baseText)}`
              );
              const tdata = await tRes.json();
              const translated = (tdata && tdata[0]) ? tdata[0].map((p: any) => p[0]).join('') : baseText;
              if (mounted) setModalDesc(translated || baseText);
            } catch (err) {
              if (mounted) setModalDesc(baseText);
            }
        }
          // Also fetch stats for the modal (hp, attack...)
          try {
            const pRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${selected}`);
            const pData = await pRes.json();
            const stats = (pData.stats || []).map((s: any) => ({ name: s.stat.name, value: s.base_stat }));
            if (mounted) setModalStats(stats);
          } catch (err) {
            if (mounted) setModalStats([]);
          }
      } catch (e) {
        if (mounted) setModalDesc('Descrição não disponível.');
      } finally {
        if (mounted) setLoadingDesc(false);
      }
    }

    if (modalVisible && selected) loadDescription();
    return () => { mounted = false; };
  }, [selected, modalVisible]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="auto" />

      <View style={styles.header}>
        <Text style={styles.title}>Pokédex</Text>
      </View>

      <TextInput
        placeholder="Pesquisar Pokémon..."
        value={query}
        onChangeText={setQuery}
        style={styles.search}
        placeholderTextColor="#7f1d1d"
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.name}
        numColumns={3}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <PokemonCard
            {...item}
            onPress={() => {
              setSelected(item.name);
              setModalImage(item.image);
              setModalVisible(true);
            }}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>Nenhum Pokémon encontrado.</Text>}
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalImageContainer}>
              {modalImage ? (
                <Image source={{ uri: modalImage }} style={styles.modalImage} />
              ) : (
                <View style={[styles.modalImage, { backgroundColor: '#eee' }]} />
              )}
            </View>

            <Image
              source={{ uri: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png' }}
              style={styles.modalPokeball}
            />

            <View style={styles.modalTextContainer}>
              <Text style={styles.modalTitle}>{selected ? capitalize(selected) : ''}</Text>

                {loadingDesc ? (
                  <ActivityIndicator size="large" color="#c62828" />
                ) : (
                  <ScrollView>
                    <Text style={styles.modalDesc}>{modalDesc || 'Descrição não disponível.'}</Text>

                    {modalStats && modalStats.length > 0 && (
                      <View style={{ marginTop: 12 }}>
                        <Text style={{ fontWeight: '700', color: '#444', marginBottom: 6 }}>Stats</Text>
                        {modalStats.map((s) => (
                          <View key={s.name} style={styles.statRow}>
                            <Text style={styles.statName}>{statLabel(s.name)}</Text>
                            <View style={styles.statBarBackground}>
                              <View style={[styles.statBarFill, { width: `${Math.min(100, (s.value / 255) * 100)}%` }]} />
                            </View>
                            <Text style={styles.statValue}>{s.value}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </ScrollView>
                )}

              <Pressable
                onPress={() => {
                  setModalVisible(false);
                  setSelected(null);
                  setModalDesc('');
                  setModalImage(null);
                }}
                style={styles.modalClose}
              >
                <Text style={styles.modalCloseText}>Fechar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function statLabel(key: string) {
  switch (key) {
    case 'hp': return 'HP';
    case 'attack': return 'Attack';
    case 'defense': return 'Defense';
    case 'special-attack': return 'Sp. Atk';
    case 'special-defense': return 'Sp. Def';
    case 'speed': return 'Speed';
    default: return key;
  }
}

function typeColor(type: string) {
  const map: Record<string,string> = {
    normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C', grass: '#7AC74C', ice: '#96D9D6',
    fighting: '#C22E28', poison: '#A33EA1', ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
    rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC', dark: '#705746', steel: '#B7B7CE', fairy: '#D685AD'
  };
  return map[type] || '#777';
}

function typeIcon(type: string) {
  const icons: Record<string,string> = {
    normal: '⚪', fire: '🔥', water: '💧', electric: '⚡', grass: '🌿', ice: '🧊',
    fighting: '🥊', poison: '☠️', ground: '🌎', flying: '🕊️', psychic: '🔮', bug: '🐛',
    rock: '🪨', ghost: '👻', dragon: '🐉', dark: '🌑', steel: '⚙️', fairy: '✨'
  };
  return icons[type] || '•';
}

function shortLabel(type: string) {
  return type.length > 3 ? type.substring(0, 3).toUpperCase() : type.toUpperCase();
}

function PokemonCard({ name, image, onPress }: Pokemon & { onPress: () => void }) {
  const [types, setTypes] = useState<string[]>([]);
  const [hp, setHp] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    async function fetchDetails() {
      try {
        const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${name}`);
        const data = await res.json();
        if (!mounted) return;
        const t = (data.types || []).map((p: any) => p.type.name);
        setTypes(t);
        const hpStat = (data.stats || []).find((s: any) => s.stat.name === 'hp');
        setHp(hpStat ? hpStat.base_stat : null);
      } catch (e) {
        // ignore
      }
    }
    fetchDetails();
    return () => { mounted = false; };
  }, [name]);

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <Image source={{ uri: image }} style={styles.image} />
      <Text style={styles.name}>{capitalize(name)}</Text>

      <View style={styles.typeRow}>
        {types.map((t) => (
          <View key={t} style={[styles.typeBadge, { backgroundColor: typeColor(t) }]}>
            <Text style={styles.typeText}>{typeIcon(t)} {shortLabel(t)}</Text>
          </View>
        ))}
      </View>

      {hp !== null && <Text style={{ marginTop: 6, color: '#666' }}>HP: {hp}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff9c4' },
  header: {
    backgroundColor: '#c62828',
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    elevation: 4,
  },
  title: { fontSize: 26, fontWeight: '700', color: '#fff' },
  search: {
    marginHorizontal: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#fff5f5',
    borderWidth: 1,
    borderColor: '#ef9a9a',
    marginBottom: 8,
  },
  list: { paddingHorizontal: 8, paddingBottom: 32 },
  card: {
    flex: 1,
    backgroundColor: '#fffaf0',
    margin: 8,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    elevation: 2,
  },
  image: { width: 96, height: 96 },
  name: { marginTop: 8, fontWeight: '700', color: '#8b0000' },
  desc: { marginTop: 6, color: '#5d4037', fontSize: 12, textAlign: 'center' },
  empty: { textAlign: 'center', marginTop: 24, color: '#666' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '88%', maxWidth: 720, backgroundColor: '#fff', borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'flex-start' },
  modalImageContainer: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  modalImage: { width: 130, height: 130, borderRadius: 10, resizeMode: 'contain' },
  modalTextContainer: { flex: 1, paddingLeft: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#c62828', marginBottom: 6 },
  modalDesc: { color: '#333', fontSize: 14, lineHeight: 20 },
  modalClose: { marginTop: 12, backgroundColor: '#c62828', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start' },
  modalCloseText: { color: '#fff', fontWeight: '700' },
  modalPokeball: { position: 'absolute', top: 8, right: 8, width: 36, height: 36, opacity: 0.9 },
  statRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  statName: { width: 80, color: '#444' },
  statBarBackground: { flex: 1, height: 10, backgroundColor: '#eee', borderRadius: 6, marginHorizontal: 8 },
  statBarFill: { height: 10, backgroundColor: '#c62828', borderRadius: 6 },
  statValue: { width: 36, textAlign: 'right', color: '#333' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginRight: 6 },
  typeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, justifyContent: 'center' },
});

