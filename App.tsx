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
  const [modalTypes, setModalTypes] = useState<string[]>([]);
  const [modalHeight, setModalHeight] = useState<number | null>(null);
  const [modalWeight, setModalWeight] = useState<number | null>(null);
  const [modalAbilities, setModalAbilities] = useState<string[]>([]);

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
      setModalTypes([]);
      setModalHeight(null);
      setModalWeight(null);
      setModalAbilities([]);
      try {
        const res = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${selected}`);
        const data = await res.json();
        const entries = data.flavor_text_entries || [];
        const ptEntry = entries.find((e: any) => e.language?.name === 'pt-BR') || entries.find((e: any) => e.language?.name === 'pt');
        let description = '';
        if (ptEntry) {
          description = ptEntry.flavor_text.replace(/\n|\f/g, ' ');
        } else {
          const enEntry = entries.find((e: any) => e.language?.name === 'en') || entries[0];
          description = enEntry ? enEntry.flavor_text.replace(/\n|\f/g, ' ') : 'Descrição não disponível.';
          try {
            const tRes = await fetch(
              `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(description)}`
            );
            const tdata = await tRes.json();
            const translated = (tdata && tdata[0]) ? tdata[0].map((p: any) => p[0]).join('') : description;
            description = translated || description;
          } catch {}
        }
        if (mounted) setModalDesc(description);
        try {
          const pRes = await fetch(`https://pokeapi.co/api/v2/pokemon/${selected}`);
          const pData = await pRes.json();
          const stats = (pData.stats || []).map((s: any) => ({ name: s.stat.name, value: s.base_stat }));
          const types = (pData.types || []).map((t: any) => t.type.name);
          const abilities = (pData.abilities || []).map((a: any) =>
            capitalize((a.ability.name || '').replace(/-/g, ' '))
          );
          if (mounted) {
            setModalStats(stats);
            setModalTypes(types);
            setModalHeight(pData.height);
            setModalWeight(pData.weight);
            setModalAbilities(abilities);
          }
        } catch (err) {
          if (mounted) {
            setModalStats([]);
            setModalTypes([]);
            setModalHeight(null);
            setModalWeight(null);
            setModalAbilities([]);
          }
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
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.title}>Pokédex</Text>
      </View>

      <TextInput
        placeholder="Pesquisar Pokémon..."
        value={query}
        onChangeText={setQuery}
        style={styles.search}
        placeholderTextColor="#B0B0B0"
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.name}
        numColumns={2}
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
                <Image
                  source={{ uri: modalImage }}
                  style={styles.modalImage}
                  accessibilityLabel={`Imagem do Pokémon ${selected ? capitalize(selected) : 'selecionado'}`}
                />
              ) : (
                <View style={[styles.modalImage, { backgroundColor: '#eee' }]} />
              )}
            </View>

            <Image
              source={{ uri: 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/poke-ball.png' }}
              style={styles.modalPokeball}
              accessibilityLabel="Ícone da Pokébola"
            />

            <View style={styles.modalTextContainer}>
              <Text style={styles.modalTitle}>{selected ? capitalize(selected) : ''}</Text>
              <View style={styles.modalTagRow}>
                {modalTypes.map((t) => (
                  <View key={t} style={[styles.typeBadge, { backgroundColor: typeColor(t), marginBottom: 4 }]}> 
                    <Text style={styles.typeText}>{typeIcon(t)} {shortLabel(t)}</Text>
                  </View>
                ))}
              </View>

              {loadingDesc ? (
                <ActivityIndicator size="large" color="#fff" />
              ) : (
                <ScrollView>
                  <View style={styles.modalInfoGrid}>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.infoLabel}>Altura</Text>
                      <Text style={styles.infoValue}>{modalHeight !== null ? `${(modalHeight / 10).toFixed(1)} m` : '—'}</Text>
                    </View>
                    <View style={styles.modalInfoCard}>
                      <Text style={styles.infoLabel}>Peso</Text>
                      <Text style={styles.infoValue}>{modalWeight !== null ? `${(modalWeight / 10).toFixed(1)} kg` : '—'}</Text>
                    </View>
                  </View>
                  <View style={styles.modalInfoBox}>
                    <Text style={styles.infoLabel}>Habilidades</Text>
                    <Text style={styles.infoValue}>{modalAbilities.length > 0 ? modalAbilities.join(', ') : 'Não disponível'}</Text>
                  </View>
                  <View style={styles.modalSection}>
                    <Text style={styles.sectionTitle}>Descrição</Text>
                    <Text style={styles.modalDesc}>{modalDesc || 'Descrição não disponível.'}</Text>
                  </View>
                  {modalStats && modalStats.length > 0 && (
                    <View style={{ marginTop: 14 }}>
                      <Text style={styles.sectionTitle}>Status</Text>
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
      <Image
        source={{ uri: image }}
        style={styles.image}
        accessibilityLabel={`Sprite do Pokémon ${capitalize(name)}`}
      />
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
  container: { flex: 1, backgroundColor: '#090909' },
  header: {
    backgroundColor: '#111111',
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    elevation: 5,
  },
  title: { fontSize: 26, fontWeight: '700', color: '#F5F5F5' },
  search: {
    marginHorizontal: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 8,
    color: '#EEE',
  },
  list: { paddingHorizontal: 8, paddingBottom: 32 },
  card: {
    flex: 1,
    backgroundColor: '#121212',
    margin: 8,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    elevation: 3,
  },
  image: { width: 96, height: 96 },
  name: { marginTop: 8, fontWeight: '700', color: '#F2F2F2' },
  desc: { marginTop: 6, color: '#BBBBBB', fontSize: 12, textAlign: 'center' },
  empty: { textAlign: 'center', marginTop: 24, color: '#CCCCCC' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', maxWidth: 720, backgroundColor: '#161616', borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'flex-start' },
  modalImageContainer: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center' },
  modalImage: { width: 130, height: 130, borderRadius: 16, resizeMode: 'contain' },
  modalTextContainer: { flex: 1, paddingLeft: 12 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF', marginBottom: 8 },
  modalTagRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 },
  modalInfoGrid: { flexDirection: 'row', justifyContent: 'space-between' },
  modalInfoCard: { flex: 1, backgroundColor: '#1E1E1E', borderRadius: 12, padding: 10, marginBottom: 10 },
  modalInfoBox: { backgroundColor: '#1E1E1E', borderRadius: 12, padding: 12, marginBottom: 10 },
  infoLabel: { color: '#A3A3A3', fontSize: 12, marginBottom: 4, fontWeight: '700' },
  infoValue: { color: '#F5F5F5', fontSize: 14, lineHeight: 20 },
  modalSection: { marginBottom: 10 },
  sectionTitle: { color: '#F5F5F5', fontSize: 14, fontWeight: '800', marginBottom: 6 },
  modalDesc: { color: '#DCDCDC', fontSize: 14, lineHeight: 20 },
  modalClose: { marginTop: 10, backgroundColor: '#F5F5F5', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12, alignSelf: 'flex-start' },
  modalCloseText: { color: '#111', fontWeight: '700' },
  modalPokeball: { position: 'absolute', top: 8, right: 8, width: 36, height: 36, opacity: 0.85 },
  statRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  statName: { width: 80, color: '#E0E0E0' },
  statBarBackground: { flex: 1, height: 10, backgroundColor: '#2A2A2A', borderRadius: 6, marginHorizontal: 8 },
  statBarFill: { height: 10, backgroundColor: '#E0E0E0', borderRadius: 6 },
  statValue: { width: 36, textAlign: 'right', color: '#F5F5F5' },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginRight: 6 },
  typeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, justifyContent: 'center' },
});

