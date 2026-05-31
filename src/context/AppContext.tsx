import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { UserProfile, Connection, Message, Session, PolicyLab, Exhibitor, Announcement } from "../types";

interface ChatPartner {
  id: string;
  fullName: string;
  userType: string;
  profilePhoto?: string;
  country: string;
  organization: string;
}

interface AppContextType {
  currentUser: UserProfile | null;
  profiles: UserProfile[];
  connections: Connection[];
  activeMessages: Message[];
  announcements: Announcement[];
  sessions: Session[];
  exhibitors: Exhibitor[];
  leaderboard: UserProfile[];
  matches: { profile: UserProfile; score: number; reason: string }[];
  isMatchingLoading: boolean;
  activeLab: any | null; // Detailed Policy Lab layout

  // Authentication
  login: (email: string, password?: string) => Promise<boolean>;
  register: (form: any) => Promise<boolean>;
  logout: () => void;
  updateProfile: (data: any) => Promise<boolean>;
  deleteAccount: () => Promise<boolean>;
  blockUser: (targetId: string) => Promise<boolean>;
  unblockUser: (targetId: string) => Promise<boolean>;

  // Loaders
  loadProfiles: (filters?: any) => Promise<void>;
  loadConnections: () => Promise<void>;
  loadAnnouncements: () => Promise<void>;
  loadSessions: (dayIndex?: number, category?: string) => Promise<void>;
  loadExhibitors: () => Promise<void>;
  loadLeaderboard: () => Promise<void>;
  loadActiveLab: (labId: string) => Promise<void>;

  // Networking
  sendConnectionRequest: (receiverId: string) => Promise<void>;
  respondConnectionRequest: (connectionId: string, status: 'connected' | 'rejected') => Promise<void>;

  // Discussions & Forums
  postLabDiscussion: (labId: string, content: string) => Promise<void>;
  voteInLabPoll: (pollId: string, optionIndex: number) => Promise<void>;

  // Messaging
  loadChatMessages: (chatType: 'private' | 'group', targetId: string) => Promise<void>;
  sendChatMessage: (chatType: 'private' | 'group', targetId: string, content: string) => Promise<void>;
  addMessageReaction: (messageId: string, emoji: string) => Promise<void>;

  // Exhibitor Engagement
  submitExhibitorReview: (exhibitorId: string, rating: number, comment: string) => Promise<void>;
  requestExhibitorMeeting: (exhibitorId: string, slot: string, title?: string) => Promise<void>;

  // AI Helpers
  runSmartMatching: () => Promise<void>;
  askAIConcierge: (text: string) => Promise<string>;
  conciergeChatHistory: { role: 'user' | 'model'; text: string }[];
  clearConciergeChat: () => void;
  isConciergeLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem("oyf_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [exhibitors, setExhibitors] = useState<Exhibitor[]>([]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [matches, setMatches] = useState<{ profile: UserProfile; score: number; reason: string }[]>([]);
  const [activeLab, setActiveLab] = useState<any | null>(null);

  const [isMatchingLoading, setIsMatchingLoading] = useState(false);
  const [isConciergeLoading, setIsConciergeLoading] = useState(false);
  const [conciergeChatHistory, setConciergeChatHistory] = useState<{ role: 'user' | 'model'; text: string }[]>([]);

  // Periodically refresh items if logged in
  useEffect(() => {
    if (currentUser) {
      loadConnections();
      loadAnnouncements();
      loadProfiles();
      loadSessions();
      loadExhibitors();
      loadLeaderboard();
    }
  }, [currentUser?.id]);

  const login = async (email: string, password?: string): Promise<boolean> => {
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Login failed");
      }
      const data = await response.json();
      setCurrentUser(data.profile);
      localStorage.setItem("oyf_user", JSON.stringify(data.profile));
      return true;
    } catch (err: any) {
      console.error(err.message);
      throw err;
    }
  };

  const register = async (form: any): Promise<boolean> => {
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Registration failed");
      }
      const data = await response.json();
      setCurrentUser(data.profile);
      localStorage.setItem("oyf_user", JSON.stringify(data.profile));
      return true;
    } catch (err: any) {
      console.error(err);
      throw err;
    }
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem("oyf_user");
    setMatches([]);
    setConciergeChatHistory([]);
  };

  const updateProfile = async (data: any): Promise<boolean> => {
    if (!currentUser) return false;
    try {
      const response = await fetch(`/api/profiles/${currentUser.id}/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error("Update failure");
      const updated = await response.json();
      setCurrentUser(updated);
      localStorage.setItem("oyf_user", JSON.stringify(updated));
      loadProfiles();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const deleteAccount = async (): Promise<boolean> => {
    if (!currentUser) return false;
    try {
      const response = await fetch(`/api/profiles/${currentUser.id}`, {
        method: "DELETE"
      });
      if (!response.ok) throw new Error("Deletion failed");
      logout();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const blockUser = async (targetId: string): Promise<boolean> => {
    if (!currentUser) return false;
    try {
      const response = await fetch(`/api/profiles/${currentUser.id}/block`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId })
      });
      if (!response.ok) throw new Error("Blocking failed");
      const updated = await response.json();
      setCurrentUser(updated);
      localStorage.setItem("oyf_user", JSON.stringify(updated));
      loadProfiles();
      loadConnections();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const unblockUser = async (targetId: string): Promise<boolean> => {
    if (!currentUser) return false;
    try {
      const response = await fetch(`/api/profiles/${currentUser.id}/unblock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId })
      });
      if (!response.ok) throw new Error("Unblocking failed");
      const updated = await response.json();
      setCurrentUser(updated);
      localStorage.setItem("oyf_user", JSON.stringify(updated));
      loadProfiles();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const loadProfiles = async (filters: any = {}) => {
    try {
      const queryParams = new URLSearchParams();
      if (currentUser) queryParams.append("currentUserId", currentUser.id);
      if (filters.search) queryParams.append("search", filters.search);
      if (filters.country) queryParams.append("country", filters.country);
      if (filters.userType) queryParams.append("userType", filters.userType);
      if (filters.skill) queryParams.append("skill", filters.skill);
      if (filters.interest) queryParams.append("interest", filters.interest);

      const response = await fetch(`/api/profiles?${queryParams.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setProfiles(data);
      }
    } catch (err) {
      console.error("Failed to load profiles:", err);
    }
  };

  const loadConnections = async () => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/connections/${currentUser.id}`);
      if (response.ok) {
        const data = await response.json();
        setConnections(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadAnnouncements = async () => {
    try {
      const response = await fetch("/api/announcements");
      if (response.ok) {
        const data = await response.json();
        setAnnouncements(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadSessions = async (dayIndex?: number, category?: string) => {
    try {
      const queryParams = new URLSearchParams();
      if (dayIndex) queryParams.append("day", dayIndex.toString());
      if (category) queryParams.append("category", category);
      const response = await fetch(`/api/schedule?${queryParams.toString()}`);
      if (response.ok) {
        const data = await response.json();
        setSessions(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadExhibitors = async () => {
    try {
      const response = await fetch("/api/exhibitors");
      if (response.ok) {
        const data = await response.json();
        setExhibitors(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadLeaderboard = async () => {
    try {
      const response = await fetch("/api/gamification/leaderboard");
      if (response.ok) {
        const data = await response.json();
        setLeaderboard(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadActiveLab = async (labId: string) => {
    try {
      const response = await fetch(`/api/labs/${labId}`);
      if (response.ok) {
        const data = await response.json();
        setActiveLab(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const sendConnectionRequest = async (receiverId: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch("/api/connections/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderId: currentUser.id, receiverId })
      });
      if (response.ok) {
        await loadConnections();
        // Give score increment directly
        setCurrentUser(prev => prev ? { ...prev, networkingScore: (prev.networkingScore || 100) + 15 } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const respondConnectionRequest = async (connectionId: string, status: 'connected' | 'rejected') => {
    if (!currentUser) return;
    try {
      const response = await fetch("/api/connections/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId, status, userId: currentUser.id })
      });
      if (response.ok) {
        await loadConnections();
        await loadProfiles();
        if (status === 'connected') {
          setCurrentUser(prev => prev ? { 
            ...prev, 
            connectionCount: (prev.connectionCount || 0) + 1,
            networkingScore: (prev.networkingScore || 100) + 50
          } : null);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const postLabDiscussion = async (labId: string, content: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/labs/${labId}/discussions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, content })
      });
      if (response.ok) {
        await loadActiveLab(labId);
        setCurrentUser(prev => prev ? { ...prev, networkingScore: (prev.networkingScore || 100) + 20 } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const voteInLabPoll = async (pollId: string, optionIndex: number) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/labs/polls/${pollId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, optionIndex })
      });
      if (response.ok) {
        if (activeLab) {
          await loadActiveLab(activeLab.id);
        }
        setCurrentUser(prev => prev ? { ...prev, networkingScore: (prev.networkingScore || 100) + 10 } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadChatMessages = async (chatType: 'private' | 'group', targetId: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/messages/${chatType}/${targetId}?currentUserId=${currentUser.id}`);
      if (response.ok) {
        const data = await response.json();
        setActiveMessages(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const sendChatMessage = async (chatType: 'private' | 'group', targetId: string, content: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chatType,
          targetId,
          senderId: currentUser.id,
          content
        })
      });
      if (response.ok) {
        await loadChatMessages(chatType, targetId);
        setCurrentUser(prev => prev ? { ...prev, networkingScore: (prev.networkingScore || 100) + 5 } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const addMessageReaction = async (messageId: string, emoji: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/messages/${messageId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          userName: currentUser.fullName,
          emoji
        })
      });
      if (response.ok) {
        // find in active messages and reload
        const updated = await response.json();
        setActiveMessages(prev => prev.map(m => m.id === messageId ? updated : m));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const submitExhibitorReview = async (exhibitorId: string, rating: number, comment: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/exhibitors/${exhibitorId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id, rating, comment })
      });
      if (response.ok) {
        await loadExhibitors();
        setCurrentUser(prev => prev ? { ...prev, networkingScore: (prev.networkingScore || 100) + 15 } : null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const requestExhibitorMeeting = async (exhibitorId: string, slot: string, title?: string) => {
    if (!currentUser) return;
    try {
      const response = await fetch(`/api/exhibitors/${exhibitorId}/meeting`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterId: currentUser.id, slot, title })
      });
      if (response.ok) {
        await loadExhibitors();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const runSmartMatching = async () => {
    if (!currentUser) return;
    setIsMatchingLoading(true);
    try {
      const response = await fetch("/api/ai/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: currentUser.id })
      });
      if (response.ok) {
        const data = await response.json();
        setMatches(data.matches);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsMatchingLoading(false);
    }
  };

  const askAIConcierge = async (text: string): Promise<string> => {
    setIsConciergeLoading(true);
    const updatedHistory = [...conciergeChatHistory, { role: 'user' as const, text }];
    setConciergeChatHistory(updatedHistory);
    try {
      const response = await fetch("/api/ai/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          userId: currentUser?.id,
          history: conciergeChatHistory
        })
      });
      if (!response.ok) throw new Error("Assistant failed.");
      const data = await response.json();
      setConciergeChatHistory(prev => [...prev, { role: 'model' as const, text: data.response }]);
      return data.response;
    } catch (err) {
      console.error(err);
      const errResponse = "I'm having trouble connecting to my central server right now, but OYF 2026 is scheduled for August 19-23 at Valley View University in Accra! How else can I assist you?";
      setConciergeChatHistory(prev => [...prev, { role: 'model' as const, text: errResponse }]);
      return errResponse;
    } finally {
      setIsConciergeLoading(false);
    }
  };

  const clearConciergeChat = () => {
    setConciergeChatHistory([]);
  };

  return (
    <AppContext.Provider value={{
      currentUser,
      profiles,
      connections,
      activeMessages,
      announcements,
      sessions,
      exhibitors,
      leaderboard,
      matches,
      isMatchingLoading,
      activeLab,
      login,
      register,
      logout,
      updateProfile,
      deleteAccount,
      blockUser,
      unblockUser,
      loadProfiles,
      loadConnections,
      loadAnnouncements,
      loadSessions,
      loadExhibitors,
      loadLeaderboard,
      loadActiveLab,
      sendConnectionRequest,
      respondConnectionRequest,
      postLabDiscussion,
      voteInLabPoll,
      loadChatMessages,
      sendChatMessage,
      addMessageReaction,
      submitExhibitorReview,
      requestExhibitorMeeting,
      runSmartMatching,
      askAIConcierge,
      conciergeChatHistory,
      clearConciergeChat,
      isConciergeLoading
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used inside an AppProvider");
  }
  return context;
};
