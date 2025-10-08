import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  StyleSheet,
  Image,
  TextInput,
  TouchableOpacity,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";

const API_KEY = Constants.expoConfig?.extra?.API_KEY;
const BASE_URL = "https://cis.kku.ac.th";
const DEFAULT_AVATAR = "https://i.sstatic.net/l60Hf.png";

export default function MainPage() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState("");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [commentInputs, setCommentInputs] = useState({});
  const [searchQuery, setSearchQuery] = useState("");

  const filteredPosts = React.useMemo(() => {
    const q = (searchQuery || "").trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((p) => {
      const content = (p.content || "").toLowerCase();
      const author = (p.createdBy?.email || "").toLowerCase();
      const commentsMatch =
        (p.comment || []).some(
          (c) =>
            (c.content || "").toLowerCase().includes(q) ||
            (c.createdBy?.email || "").toLowerCase().includes(q)
        ) || false;
      return content.includes(q) || author.includes(q) || commentsMatch;
    });
  }, [posts, searchQuery]);

  // Helper to display email without @kkumail.com domain
  const formatEmail = (email) => {
    if (!email) return "User";
    try {
      return String(email).replace(/@kkumail\.com$/i, "");
    } catch (e) {
      return email;
    }
  };

  // Helper to format dates in a compact, readable form
  const formatDate = (iso) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (e) {
      return iso || "";
    }
  };

  // Load token and user from storage
  useEffect(() => {
    const load = async () => {
      try {
        const storedToken = await AsyncStorage.getItem("token");
        const storedUser = await AsyncStorage.getItem("user");
        if (storedToken) setToken(storedToken);
        if (storedUser) setUser(JSON.parse(storedUser));
      } catch (e) {
        console.error("Error loading auth data:", e);
      }
    };
    load();
  }, []);

  const fetchPosts = React.useCallback(
    async (showLoading = true) => {
      if (!token) return;
      if (showLoading) setLoading(true);
      try {
        const res = await fetch(`${BASE_URL}/api/classroom/status`, {
          method: "GET",
          headers: {
            accept: "application/json",
            "x-api-key": API_KEY,
            Authorization: `Bearer ${token}`,
          },
        });
        const data = await res.json();
        const serverPosts = data.data
          ? Array.isArray(data.data)
            ? data.data
            : [data.data]
          : [];

        const mergedPosts = serverPosts.map((sp) => {
          const userLiked =
            sp.like?.some((l) =>
              typeof l === "object" ? l.email === user?.email : l === user?._id
            ) || false;

          const createdByImage = sp.createdBy?.image?.startsWith("http")
            ? sp.createdBy.image
            : sp.createdBy?.image
            ? `${BASE_URL}${sp.createdBy.image}`
            : DEFAULT_AVATAR;

          return {
            ...sp,
            hasLiked: userLiked,
            createdBy: { ...sp.createdBy, image: createdByImage },
          };
        });

        mergedPosts.forEach((p) => {
          p.comment = (p.comment || []).map((c) => {
            const avatarUrl = c.createdBy?.image?.startsWith("http")
              ? c.createdBy.image
              : c.createdBy?.image
              ? `${BASE_URL}${c.createdBy.image}`
              : DEFAULT_AVATAR;
            return { ...c, createdBy: { ...c.createdBy, image: avatarUrl } };
          });
        });

        setPosts(mergedPosts);
      } catch (err) {
        console.error("Error fetching posts:", err);
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [token, user]
  );

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await fetchPosts(false);
    setRefreshing(false);
  }, [fetchPosts]);

  useFocusEffect(
    React.useCallback(() => {
      fetchPosts();
    }, [fetchPosts])
  );

  // Current user's avatar for modal
  const userAvatar = user
    ? user.image?.startsWith("http")
      ? user.image
      : user.image
      ? `${BASE_URL}${user.image}`
      : DEFAULT_AVATAR
    : DEFAULT_AVATAR;

  const STATUS_MAX = 500;

  // Post status
  const handlePost = async () => {
    if (!status.trim() || !token) return;
    try {
      const res = await fetch(`${BASE_URL}/api/classroom/status`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "x-api-key": API_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content: status }),
      });
      const data = await res.json();
      if (data && data.data) {
        const postedBy = data.data.createdBy;
        const avatarUrl = postedBy?.image?.startsWith("http")
          ? postedBy.image
          : postedBy?.image
          ? `${BASE_URL}${postedBy.image}`
          : DEFAULT_AVATAR;

        const newPost = {
          ...data.data,
          createdBy: { ...postedBy, image: avatarUrl },
          comment: [],
          like: [],
          hasLiked: false,
        };

        setPosts([newPost, ...posts]);
        setStatus("");
        setModalVisible(false);
      }
    } catch (err) {
      console.error("Error posting status:", err);
    }
  };

  // Toggle like
  const toggleLike = async (postId, hasLiked) => {
    if (!token) return;
    const postIndex = posts.findIndex((p) => p._id === postId);
    if (postIndex === -1) return;
    const newPosts = [...posts];
    const post = newPosts[postIndex];

    try {
      if (!hasLiked) {
        await fetch(`${BASE_URL}/api/classroom/like`, {
          method: "POST",
          headers: {
            accept: "application/json",
            "x-api-key": API_KEY,
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ statusId: postId }),
        });
        post.hasLiked = true;
        post.like = [...(post.like || []), user._id];
      } else {
        await fetch(`${BASE_URL}/api/classroom/like`, {
          method: "DELETE",
          headers: {
            accept: "application/json",
            "x-api-key": API_KEY,
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ statusId: postId }),
        });
        post.hasLiked = false;
        post.like = (post.like || []).filter((l) => l !== user._id);
      }
      setPosts(newPosts);
    } catch (err) {
      console.error("Like/Unlike error:", err);
    }
  };

  // Add comment
  const addComment = async (postId) => {
    if (!token) return;
    const text = commentInputs[postId]?.trim();
    if (!text) return;

    const postIndex = posts.findIndex((p) => p._id === postId);
    if (postIndex === -1) return;

    const newPosts = [...posts];
    const newComment = {
      _id: Date.now().toString(),
      content: text,
      createdBy: {
        email: user?.email,
        image: user?.image?.startsWith("http")
          ? user.image
          : user?.image
          ? `${BASE_URL}${user.image}`
          : DEFAULT_AVATAR,
      },
      createdAt: new Date().toISOString(),
    };

    try {
      await fetch(`${BASE_URL}/api/classroom/comment`, {
        method: "POST",
        headers: {
          accept: "application/json",
          "x-api-key": API_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ content: text, statusId: postId }),
      });

      newPosts[postIndex].comment = [
        ...(newPosts[postIndex].comment || []),
        newComment,
      ];
      setPosts(newPosts);
      setCommentInputs({ ...commentInputs, [postId]: "" });
    } catch (err) {
      console.error("Add comment error:", err);
    }
  };

  // Delete post
  const deletePost = async (postId) => {
    if (!token) return;
    const postIndex = posts.findIndex((p) => p._id === postId);
    if (postIndex === -1) return;

    try {
      const res = await fetch(`${BASE_URL}/api/classroom/status/${postId}`, {
        method: "DELETE",
        headers: {
          accept: "application/json",
          "x-api-key": API_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (res.ok) {
        setPosts(posts.filter((p) => p._id !== postId));
      } else {
        console.error("Failed to delete post:", res.status);
      }
    } catch (err) {
      console.error("Error deleting post:", err);
    }
  };

  // Sign-out removed per request

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#25a46a" />
        <Text style={{ marginTop: 8, color: "#555" }}>Loading posts...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.topBar}>
        <Text style={styles.appTitle}>News Feed</Text>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={18} color="#555" />
          <TextInput
            placeholder="Search posts..."
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessibilityLabel="Search posts input"
          />
        </View>
      </View>

      <FlatList
        style={{ marginVertical: 4 }}
        data={filteredPosts}
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyExtractor={(post) => post._id}
        renderItem={({ item }) => {
          const likeCount = item.like ? item.like.length : 0;

          return (
            <View style={styles.card}>
              {/* Header */}
              <View style={styles.postHeader}>
                <View style={styles.postLeft}>
                  <Image
                    source={{ uri: item.createdBy?.image || DEFAULT_AVATAR }}
                    style={styles.avatar}
                  />
                  <View style={styles.postMeta}>
                    <Text style={styles.author}>
                      {formatEmail(item.createdBy?.email || "User")}
                    </Text>
                    <Text style={styles.time}>{formatDate(item.createdAt)}</Text>
                  </View>
                </View>

                <View style={styles.postRight}>
                  {item.createdBy?._id === user?._id && (
                    <TouchableOpacity
                      onPress={() => deletePost(item._id)}
                      style={styles.deleteButtonTop}
                      accessibilityLabel="Delete post"
                    >
                      <Ionicons name="trash" size={18} color="#c0392b" />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => toggleLike(item._id, item.hasLiked)}
                    style={styles.likeButtonTop}
                  >
                    <Text
                      style={[
                        styles.likeCountTop,
                        { color: item.hasLiked ? "#25a46a" : "#555" },
                      ]}
                    >
                      {likeCount}
                    </Text>
                    <Ionicons
                      name={item.hasLiked ? "heart" : "heart-outline"}
                      size={20}
                      color={item.hasLiked ? "#25a46a" : "#555"}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Content */}
              <Text style={styles.content}>{item.content}</Text>

              {/* Actions */}
              <View style={styles.cardActionsRow}>
                <View style={{ flex: 1 }} />
                <View style={styles.actionsRight}>
                  {/* actions (like, share etc.) can go here if needed */}
                </View>
              </View>

              {/* Comments */}
              {item.comment?.map((c) => (
                <View key={c._id} style={styles.commentClean}>
                  <View style={styles.commentRow}>
                    <Image
                      source={{ uri: c.createdBy?.image || DEFAULT_AVATAR }}
                      style={styles.commentAvatar}
                    />
                    <View style={styles.commentBubble}>
                      <Text style={styles.commentAuthor}>
                        {formatEmail(c.createdBy?.email || "User")}
                      </Text>
                      <Text style={styles.commentContent}>{c.content}</Text>
                      <Text style={[styles.time, { fontSize: 11, marginTop: 6 }]}>
                        {formatDate(c.createdAt)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))}

              {/* Add Comment */}
              <View style={styles.commentInputContainer}>
                <TextInput
                  style={styles.commentInput}
                  placeholder="Write a comment..."
                  value={commentInputs[item._id] || ""}
                  onChangeText={(text) =>
                    setCommentInputs({ ...commentInputs, [item._id]: text })
                  }
                />
                <TouchableOpacity
                  style={styles.sendButton}
                  onPress={() => addComment(item._id)}
                  accessibilityLabel="Send comment"
                >
                  <Ionicons name="send" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Floating Add Post Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setModalVisible(true)}
        accessibilityLabel="Create new post"
      >
        <Ionicons name="add" size={36} color="#fff" />
      </TouchableOpacity>

      {/* Modal */}
      <Modal visible={modalVisible} animationType="fade" transparent={true}>
        <View style={styles.modalContainer}>
          <View style={styles.modalContentCard}>
            <View style={styles.modalHeader}>
              <Image source={{ uri: userAvatar }} style={styles.modalAvatar} />
              <Text style={styles.modalTitle}>Create Post</Text>
              <TouchableOpacity
                onPress={() => setModalVisible(false)}
                style={styles.modalClose}
                accessibilityLabel="Close new post"
              >
                <Ionicons name="close" size={20} color="#555" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.postTextInput}
              placeholder="What's on your mind?"
              multiline
              value={status}
              onChangeText={(t) => setStatus(t.slice(0, STATUS_MAX))}
              placeholderTextColor="#999"
            />

            <View style={styles.modalFooter}>
              <Text
                style={styles.charCount}
              >{`${status.length}/${STATUS_MAX}`}</Text>
              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => {
                    setStatus("");
                    setModalVisible(false);
                  }}
                >
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.postBtn, { opacity: status.trim() ? 1 : 0.6 }]}
                  onPress={handlePost}
                  disabled={!status.trim()}
                >
                  <Text style={styles.postBtnText}>Post</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f0f2f5" },
  topBar: {
    padding: 12,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  appTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#25a46a",
    marginBottom: 4,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: 2,
    borderRadius: 12,
  },
  searchInput: {
    marginLeft: 8,
    flex: 1,
    fontSize: 14,
    paddingVertical: 8,
    marginTop: 2,
  },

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
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  postLeft: { flexDirection: "row", alignItems: "center" },
  postRight: { marginLeft: 8 },
  postMeta: { justifyContent: "center" },
  author: { fontWeight: "600", fontSize: 14, color: "#333" },
  time: { fontSize: 11, color: "#555" },
  content: { fontSize: 15, color: "#111", marginVertical: 8, lineHeight: 20 },
  cardActions: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  cardActionsRow: { flexDirection: "row", alignItems: "center", marginTop: 8 },
  actionsRight: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  likeButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: "transparent",
  },
  likeCount: { marginLeft: 6, color: "#555" },
  likeButtonTop: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 20,
    paddingVertical: 4,
    borderRadius: 18,
    backgroundColor: "transparent",
  },
  deleteButtonTop: { marginLeft: 4, padding: 6 },
  likeCountTop: { marginRight: 4, color: "#555", fontSize: 13 },
  deleteButton: { marginRight: 4, padding: 6 },
  comment: { flexDirection: "row", alignItems: "flex-start" },
  commentClean: {
    marginTop: 6,
    paddingLeft: 8,
    paddingRight: 2,
  },
  commentBubble: {
    backgroundColor: "#ffffff",
    padding: 10,
    borderRadius: 12,
    marginLeft: 0,
    marginRight: 10,
    maxWidth: "85%",
    borderWidth: 1,
    borderColor: "#e6f5ee",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  commentRow: { flexDirection: "row-reverse", alignItems: "center" },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginLeft: 2,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    backgroundColor: "#fff",
  },
  commentAuthor: {
    fontWeight: "600",
    fontSize: 13,
    color: "#25a46a",
    marginBottom: 4,
    textAlign: "right",
  },
  commentContent: {
    fontSize: 12,
    color: "#333",
    lineHeight: 18,
    textAlign: "right",
  },
  commentInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    padding: 6,
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e6f5ee",
    marginHorizontal: 2,
  },
  commentInput: {
    flex: 1,
    borderWidth: 0,
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    marginRight: 8,
    backgroundColor: "transparent",
    fontSize: 13,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#25a46a",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  modalContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContentCard: {
    width: "92%",
    backgroundColor: "#fff",
    padding: 12,
    borderRadius: 12,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  modalAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 10 },
  modalTitle: { flex: 1, fontWeight: "600", fontSize: 16 },
  modalClose: { padding: 6 },
  postTextInput: {
    minHeight: 100,
    maxHeight: 220,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e6eef8",
    padding: 12,
    textAlignVertical: "top",
    fontSize: 14,
    backgroundColor: "#fafafa",
  },
  modalFooter: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
  },
  charCount: { color: "#777", fontSize: 12, marginLeft: 4 },
  modalButtons: { flexDirection: "row", marginLeft: "auto" },
  cancelBtn: { paddingVertical: 8, paddingHorizontal: 12, marginRight: 8 },
  cancelText: { color: "#555" },
  postBtn: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    backgroundColor: "#25a46a",
    borderRadius: 8,
  },
  postBtnText: { color: "#fff", fontWeight: "600" },
  fab: {
    position: "absolute",
    bottom: 28,
    right: 28,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: "#25a46a",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
});
