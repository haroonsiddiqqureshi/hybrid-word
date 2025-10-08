import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Image,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";

const DEFAULT_AVATAR = "https://i.sstatic.net/l60Hf.png";
const BASE_URL = "https://cis.kku.ac.th";
const API_KEY = Constants.expoConfig?.extra?.API_KEY;

export default function ProfilePage() {
  const [token, setToken] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigation = useNavigation();

  const fetchProfile = async (userToken) => {
    setLoading(true);
    try {
      const response = await fetch(`${BASE_URL}/api/classroom/profile`, {
        method: "GET",
        headers: {
          accept: "application/json",
          "x-api-key": API_KEY,
          Authorization: `Bearer ${userToken}`,
        },
      });
      const result = await response.json();
      setProfile(result.data);
    } catch (e) {
      console.error("Fetch Profile Error:", e);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadTokenAndProfile = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        if (storedToken) {
          setToken(storedToken);
          fetchProfile(storedToken);
        } else {
          setLoading(false);
          setProfile(null);
        }
      } catch (e) {
        console.error("Error loading token:", e);
        setLoading(false);
      }
    };
    loadTokenAndProfile();
  }, []);

  if (loading) {
    return (
      <ActivityIndicator size="large" color="#007AFF" style={{ flex: 1 }} />
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Failed to load profile.</Text>
      </SafeAreaView>
    );
  }

  const getImageUrl = (img) =>
    img?.startsWith("http") ? img : img ? `${BASE_URL}${img}` : DEFAULT_AVATAR;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.avatarWrapper}>
            <Image
              source={{ uri: getImageUrl(profile.image) }}
              style={styles.avatar}
            />
          </View>
          <Text style={styles.name}>{`${profile.firstname || ""} ${
            profile.lastname || ""
          }`}</Text>
          <Text style={styles.email}>{profile.email}</Text>
          <TouchableOpacity style={styles.logoutBtn} onPress={async () => {
            try {
              await AsyncStorage.removeItem("token");
              await AsyncStorage.removeItem("user");
              setProfile(null);
              setToken(null);
              navigation.navigate("signin");
            } catch (e) {
              console.error("Logout error", e);
            }
          }}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Education */}
        {profile.education && (
          <View style={styles.card}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardTitle}>Education</Text>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Major</Text>
                <Text style={styles.value}>
                  {profile.education.major || "-"}
                </Text>
                <Text style={styles.label}>Student ID</Text>
                <Text style={styles.value}>
                  {profile.education.studentId || "-"}
                </Text>
                <Text style={styles.label}>Enrollment Year</Text>
                <Text style={styles.value}>
                  {profile.education.enrollmentYear || "-"}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Advisor */}
        {profile.education?.advisor && (
          <View style={styles.card}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardTitle}>Advisor</Text>
            <View style={styles.row}>
              <View style={styles.smallAvatarWrapper}>
                <Image
                  source={{ uri: getImageUrl(profile.education.advisor.image) }}
                  style={styles.smallAvatar}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.value}>
                  {profile.education.advisor.name}
                </Text>
                <Text style={styles.muted}>
                  {profile.education.advisor.email}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Jobs */}
        {Array.isArray(profile.job) && profile.job.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardAccent} />
            <Text style={styles.cardTitle}>Jobs</Text>
            {profile.job.map((j, idx) => (
              <View key={idx} style={{ marginTop: 8 }}>
                <Text style={styles.label}>{j.title || j.role || "-"}</Text>
                <Text style={styles.muted}>
                  {j.company || j.organization || "-"}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Account Info */}
        <View style={styles.card}>
          <View style={styles.cardAccent} />
          <Text style={styles.cardTitle}>Account</Text>
          <Text style={styles.label}>Type</Text>
          <Text style={styles.value}>{profile.type || "-"}</Text>
          <Text style={styles.label}>Confirmed</Text>
          <Text style={styles.value}>{profile.confirmed ? "Yes" : "No"}</Text>
          <Text style={styles.label}>Created</Text>
          <Text style={styles.muted}>
            {profile.createdAt
              ? new Date(profile.createdAt).toLocaleString()
              : "-"}
          </Text>
          <Text style={styles.label}>Updated</Text>
          <Text style={styles.muted}>
            {profile.updatedAt
              ? new Date(profile.updatedAt).toLocaleString()
              : "-"}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f0f2f5" },
  content: { padding: 16, paddingBottom: 40 },
  header: { alignItems: "center", marginBottom: 16 },
  avatar: { width: 88, height: 88, borderRadius: 44 },
  avatarWrapper: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: "#25a46a",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  name: { fontSize: 20, fontWeight: "700", color: "#333" },
  email: { color: "#555", marginTop: 4 },
  logoutBtn: {
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#25a46a",
  },
  logoutText: { color: "#25a46a", fontWeight: "600" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(37,164,106,0.12)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
    overflow: "hidden",
  },
  cardAccent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: "#25a46a",
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  cardTitle: { fontWeight: "700", marginBottom: 8, color: "#333" },
  row: { flexDirection: "row", alignItems: "center" },
  label: { fontSize: 12, color: "#777", marginTop: 6 },
  value: { fontSize: 14, color: "#222" },
  schoolLogo: { width: 64, height: 64, borderRadius: 8, marginRight: 12 },
  smallAvatar: { width: 44, height: 44, borderRadius: 22 },
  smallAvatarWrapper: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: "#25a46a",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    backgroundColor: "#fff",
  },
  muted: { color: "#666", marginTop: 4 },
  errorText: { color: "#c0392b", textAlign: "center", marginTop: 20 },
});
