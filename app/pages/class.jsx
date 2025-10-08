import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  Image,
  ActivityIndicator,
  StyleSheet,
  TextInput,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";

const DEFAULT_AVATAR = "https://i.sstatic.net/l60Hf.png";
const BASE_URL = "https://cis.kku.ac.th";
const API_KEY = Constants.expoConfig?.extra?.API_KEY;

export default function ClassPage() {
  const [token, setToken] = useState(null);
  const [members, setMembers] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const filteredMembers = React.useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return members || [];
    return (members || []).filter((m) => {
      const name = `${m.firstname || ""} ${m.lastname || ""}`.toLowerCase();
      const email = (m.email || "").toLowerCase();
      return name.includes(q) || email.includes(q);
    });
  }, [members, searchQuery]);

  const loadToken = async () => {
    const t = await AsyncStorage.getItem("token");
    setToken(t);
  };

  useFocusEffect(
    useCallback(() => {
      loadToken();
    }, [])
  );

  const fetchMembers = useCallback(
    async (showLoading = true) => {
      if (!token) return;
      if (showLoading) setLoading(true);
      try {
        const res = await fetch(`${BASE_URL}/api/classroom/class/2565`, {
          method: "GET",
          headers: {
            accept: "application/json",
            "x-api-key": API_KEY,
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await res.json();
        console.log("Members API response:", data);

        if (data?.data) {
          setMembers(Array.isArray(data.data) ? data.data : [data.data]);
        } else {
          setMembers([]);
        }
      } catch (err) {
        console.error("Error fetching members:", err);
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [token]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMembers(false);
    setRefreshing(false);
  }, [fetchMembers]);

  useFocusEffect(
    useCallback(() => {
      fetchMembers();
    }, [fetchMembers])
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#25a46a" />
        <Text style={{ marginTop: 8, color: "#555" }}>Loading posts...</Text>
      </View>
    );
  }

  if (!members || members.length === 0) {
    return (
      <View style={styles.center}>
        <Text>No members found.</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <Text style={styles.appTitle}>Class Members</Text>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color="#555" />
          <TextInput
            placeholder="Search members..."
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Search members input"
          />
        </View>
      </View>
      <FlatList
        style={{ marginVertical: 4 }}
        contentContainerStyle={{ paddingBottom: 12 }}
  data={filteredMembers}
  refreshing={refreshing}
  onRefresh={onRefresh}
        keyExtractor={(item) => item._id}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Image
              source={{
                uri: item.image?.startsWith("http")
                  ? item.image
                  : item.image
                  ? `${BASE_URL}${item.image}`
                  : DEFAULT_AVATAR,
              }}
              style={styles.avatar}
            />
            <View>
              <Text style={styles.name}>
                {item.firstname} {item.lastname}
              </Text>
              <Text style={styles.email}>{item.email}</Text>
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f0f2f5" },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 10 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    marginHorizontal: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    flexDirection: "row",
    alignItems: "center",
  },
  name: { fontWeight: "600", fontSize: 16, color: "#333" },
  email: { fontSize: 13, color: "#555", marginTop: 4 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  topBar: {
    padding: 12,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  appTitle: { fontSize: 18, fontWeight: "700", color: "#25a46a", marginBottom: 4 },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: 2,
    borderRadius: 12,
  },
  searchInput: { marginLeft: 8, flex: 1, fontSize: 14, paddingVertical: 8, marginTop: 2},
});
