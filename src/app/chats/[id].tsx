import { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  Image,
  AlertButton,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { router, useLocalSearchParams } from 'expo-router';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  deleteField,
} from 'firebase/firestore';
import { auth, db } from '@/firebase';
import { useMessages } from '@/hooks/useMessages';
import { useChatStore } from '@/stores/chatStore';
import { useConversationsStore } from '@/stores/conversationsStore';
import { useAuthStore } from '@/stores/authStore';
import { LoadingState } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { TypingIndicator } from '@/components/ui/TypingIndicator';
import { ReactionsMenu } from '@/components/chat/ReactionsMenu';
import { MediaComposer } from '@/components/chat/MediaComposer';
import { AudioPlayer } from '@/components/chat/AudioPlayer';
import { Message } from '@/types/message';

let typingTimer: ReturnType<typeof setTimeout> | null = null;

export default function ChatRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useMessages(id);

  const { messages, loading, error, typingUsers } = useChatStore();
  const isOtherTyping = Object.entries(typingUsers).some(
    ([uid, isTyping]) => uid !== currentUid && isTyping
  );
  const currentUid = useAuthStore((s) => s.user?.uid);

  const conversation = useConversationsStore((s) =>
    s.conversations.find((c) => c.id === id),
  );
  const otherUid = conversation?.participants?.find((u) => u !== currentUid);

  const [text, setText] = useState('');
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [reactionTarget, setReactionTarget] = useState<Message | null>(null);
  const { searchQuery, setSearchQuery } = useChatStore();
  const flatListRef = useRef<FlatList<Message>>(null);

  const otherName = (() => {
    if (!conversation?.participantNames || !currentUid) return 'Chat';
    const otherUid = conversation.participants?.find((u) => u !== currentUid);
    return otherUid ? (conversation.participantNames[otherUid] ?? 'Chat') : 'Chat';
  })();

  const setTyping = useCallback(
    async (isTyping: boolean) => {
      if (!currentUid || !id) return;
      await updateDoc(doc(db, 'conversations', id), {
        [`typingUsers.${currentUid}`]: isTyping,
      }).catch(() => {});
    },
    [currentUid, id],
  );

  const onChangeText = (val: string) => {
    setText(val);
    setTyping(true);
    if (typingTimer) clearTimeout(typingTimer);
    typingTimer = setTimeout(() => setTyping(false), 2000);
  };

  const deleteMessage = async (item: Message, everyone: boolean) => {
    if (!id || !currentUid) return;
    try {
      if (everyone) {
        await updateDoc(doc(db, 'conversations', id, 'messages', item.id), {
          deletedForEveryone: true,
        });
      } else {
        const currentDeleted = item.deletedFor ?? [];
        await updateDoc(doc(db, 'conversations', id, 'messages', item.id), {
          deletedFor: [...currentDeleted, currentUid],
        });
      }
    } catch (e) {
      Alert.alert('Error', 'Could not delete message');
    }
  };

  const onMessageAction = (item: Message) => {
    if (item.deletedForEveryone) return;
    const mine = item.senderId === currentUid;
    
    const options: AlertButton[] = [
      { text: 'React', onPress: () => setReactionTarget(item) },
      { text: 'Delete for me', onPress: () => deleteMessage(item, false) },
    ];

    if (mine) {
      options.unshift({ 
        text: 'Edit', 
        onPress: () => {
          setEditingMessage(item);
          setText(item.text ?? '');
        } 
      });
      options.push({ 
        text: 'Delete for everyone', 
        onPress: () => deleteMessage(item, true), 
        style: 'destructive'
      } as AlertButton);
    }

    options.push({ text: 'Cancel', style: 'cancel' } as AlertButton);

    Alert.alert('Message Actions', '', options);
  };

  const onMediaSend = async (url: string, type: 'image' | 'video' | 'audio', duration?: number) => {
    if (!currentUid || !id) return;
    try {
      await addDoc(collection(db, 'conversations', id, 'messages'), {
        senderId: currentUid,
        type,
        mediaUrl: url,
        duration,
        createdAt: serverTimestamp(),
        readBy: { [currentUid]: serverTimestamp() },
      });
      await updateDoc(doc(db, 'conversations', id), {
        lastMessage: `[${type}]`,
        lastMessageAt: serverTimestamp(),
      });
    } catch (e) {
      Alert.alert('Error', 'Failed to send media');
    }
  };

  const toggleReaction = async (message: Message, emoji: string) => {
    if (!id || !currentUid) return;
    try {
      const currentEmoji = message.reactions?.[currentUid];
      await updateDoc(doc(db, 'conversations', id, 'messages', message.id), {
        [`reactions.${currentUid}`]: currentEmoji === emoji ? deleteField() : emoji,
      });
    } catch (e) {
      Alert.alert('Error', 'Could not update reaction');
    }
  };

  const send = async () => {
    if (!currentUid || !id || !text.trim()) return;
    const body = text.trim();
    setText('');
    if (typingTimer) clearTimeout(typingTimer);
    setTyping(false);

    try {
      if (editingMessage) {
        await updateDoc(doc(db, 'conversations', id, 'messages', editingMessage.id), {
          text: body,
          editedAt: serverTimestamp(),
        });
        setEditingMessage(null);
      } else {
        await addDoc(collection(db, 'conversations', id, 'messages'), {
          senderId: currentUid,
          type: 'text',
          text: body,
          createdAt: serverTimestamp(),
          readBy: { [currentUid]: serverTimestamp() },
        });
        await updateDoc(doc(db, 'conversations', id), {
          lastMessage: body,
          lastMessageAt: serverTimestamp(),
        });
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to send message');
    }
  };

  const visibleMessages = messages.filter(
    (m) =>
      !m.deletedForEveryone &&
      !(m.deletedFor?.includes(currentUid ?? '')) &&
      (!searchQuery || m.text?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => router.replace(`/chats/${id}`)} />;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>{otherName[0]?.toUpperCase()}</Text>
        </View>
        {!isSearching ? (
          <>
            <Text style={styles.headerName}>{otherName}</Text>
            <TouchableOpacity onPress={() => setIsSearching(true)}>
              <Text style={styles.searchIcon}>🔍</Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search..."
              autoFocus
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <TouchableOpacity onPress={() => { setIsSearching(false); setSearchQuery(''); }}>
              <Text style={styles.closeSearch}>✕</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={visibleMessages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading && visibleMessages.length === 0 ? <EmptyState message="No messages yet. Say hi!" /> : null}
        ListFooterComponent={isOtherTyping ? <TypingIndicator /> : null}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: true })
        }
        onLayout={() =>
          flatListRef.current?.scrollToEnd({ animated: false })
        }
        renderItem={({ item }) => {
          const mine = item.senderId === currentUid;
          const deleted = item.deletedForEveryone;
          const isSeen = otherUid && item.readBy?.[otherUid];
          return (
            <TouchableOpacity 
              activeOpacity={0.8}
              onLongPress={() => onMessageAction(item)}
              style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
            >
              {deleted ? (
                <Text style={styles.deletedText}>This message was deleted</Text>
              ) : (
                <>
                  {item.type === 'text' && (
                    <Text style={mine ? styles.textMine : styles.textTheirs}>
                      {searchQuery ? (
                        item.text?.split(new RegExp(`(${searchQuery})`, 'gi')).map((part, i) => 
                          part.toLowerCase() === searchQuery.toLowerCase() ? (
                            <Text key={i} style={styles.highlight}>{part}</Text>
                          ) : part
                        )
                      ) : (
                        item.text
                      )}
                    </Text>
                  )}
                  {item.type === 'image' && (
                    <Image source={{ uri: item.mediaUrl! }} style={styles.imageMedia} />
                  )}
                  {item.type === 'video' && (
                    <Video
                      source={{ uri: item.mediaUrl! }}
                      style={styles.videoMedia}
                      useNativeControls
                      resizeMode={ResizeMode.CONTAIN}
                    />
                  )}
                  {item.type === 'audio' && (
                    <AudioPlayer url={item.mediaUrl!} duration={item.duration} />
                  )}
                  {item.editedAt && (
                    <Text style={styles.editedLabel}>Edited</Text>
                  )}
                  {mine && (
                    <Text style={[styles.receipt, isSeen && styles.receiptSeen]}>
                      {isSeen ? '✓✓' : '✓'}
                    </Text>
                  )}
                  {item.reactions && (
                    <View style={styles.reactions}>
                      {Object.entries(
                        Object.values(item.reactions).reduce((acc, emoji) => {
                          acc[emoji] = (acc[emoji] || 0) + 1;
                          return acc;
                        }, {} as Record<string, number>)
                      ).map(([emoji, count]) => (
                        <View key={emoji} style={styles.reactionBadge}>
                          <Text style={styles.reactionText}>{emoji} {count > 1 ? count : ''}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </TouchableOpacity>
          );
        }}
      />
      
      <ReactionsMenu
        visible={!!reactionTarget}
        onClose={() => setReactionTarget(null)}
        onSelect={(emoji) => reactionTarget && toggleReaction(reactionTarget, emoji)}
      />

      {/* Composer */}
      <View style={styles.composer}>
        <MediaComposer conversationId={id as string} onSend={onMediaSend} />
        <TextInput
          style={styles.input}
          placeholder="Message"
          value={text}
          onChangeText={onChangeText}
          multiline
          returnKeyType="default"
          onBlur={() => setTyping(false)}
        />
        <TouchableOpacity
          style={[styles.sendButton, !text.trim() && styles.sendButtonDisabled]}
          onPress={send}
          disabled={!text.trim()}
        >
          <Text style={styles.sendText}>{editingMessage ? 'Update' : 'Send'}</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 56,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderColor: '#eee',
  },
  back: { fontSize: 22, color: '#222', paddingRight: 4 },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#222',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: { color: '#fff', fontWeight: '700' },
  headerName: { fontWeight: '600', fontSize: 17, flex: 1 },
  list: { padding: 12, gap: 6, paddingBottom: 8 },
  bubble: { padding: 10, borderRadius: 16, maxWidth: '75%' },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#222' },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#f0f0f0' },
  textMine: { color: '#fff', fontSize: 15 },
  textTheirs: { color: '#111', fontSize: 15 },
  deletedText: { color: '#aaa', fontStyle: 'italic', fontSize: 14 },
  editedLabel: { color: '#aaa', fontSize: 11, marginTop: 2 },
  composer: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderColor: '#eee',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    borderRadius: 20,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: '#222',
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: 'center',
    borderRadius: 20,
  },
  sendButtonDisabled: { opacity: 0.4 },
  sendText: { color: '#fff', fontWeight: '600' },
  searchIcon: { fontSize: 18, padding: 4 },
  searchContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, height: 36, backgroundColor: '#f0f0f0', borderRadius: 18, paddingHorizontal: 12 },
  closeSearch: { fontSize: 18, padding: 4, color: '#888' },
  highlight: { backgroundColor: '#ffd700', color: '#000' },
  receipt: { fontSize: 10, color: '#aaa', alignSelf: 'flex-end', marginTop: 2 },
  receiptSeen: { color: '#4fc3f7' },
  reactions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  reactionBadge: { backgroundColor: '#f0f0f0', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  reactionText: { fontSize: 12 },
  imageMedia: { width: 200, height: 200, borderRadius: 8, marginBottom: 4 },
  videoMedia: { width: 200, height: 200, borderRadius: 8, marginBottom: 4 },
});
