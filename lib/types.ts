export interface Profile {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface UserStats {
  posts_count: number
  followers_count: number
  following_count: number
}

export interface Post {
  id: string
  user_id: string
  image_url: string
  caption: string | null
  created_at: string
  username: string
  display_name: string | null
  avatar_url: string | null
  likes_count: number
  comments_count?: number
  is_liked: boolean
}

export interface Comment {
  id: string
  user_id: string
  post_id: string
  content: string
  created_at: string
  username: string
  display_name: string | null
  avatar_url: string | null
}

export interface Follow {
  id: string
  follower_id: string
  following_id: string
  created_at: string
}

export interface Story {
  id: string
  user_id: string
  image_url: string
  created_at: string
  expires_at: string
}

export interface StoryUser {
  user_id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  story_count: number
  has_unseen: boolean
}

export interface Conversation {
  id: string
  user1_id: string
  user2_id: string
  created_at: string
  updated_at: string
  // Joined data
  other_user?: Profile
  last_message?: Message
  unread_count?: number
}

export interface Message {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  read: boolean
  created_at: string
  // Joined data
  sender?: Profile
}
